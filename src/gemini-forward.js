// ==================== Gemini API 转发与协议转换模块 ====================
// 支持：
// - OpenAI <-> Gemini 完整对话转换（system/developer 累加、工具调用、多模态、JSON Schema、思考预算）
// - 强健的 SSE 流式转换（正确处理任意分块边界、\r\n 与 \n、EOF、reasoning_content、tool_calls）
// - 通过 executeWithFailover 自动轮换 Key、智能冷却与重试
// - OpenAI Embeddings 转发（单条与批量 batchEmbedContents）

import { API_BASE_URL, HTTP_STATUS, ERROR_TYPES } from './constants.js';
import { executeWithFailover } from './failover.js';
import { recordRequestOutcome } from './d1-storage.js';
import {
  Logger,
  normalizeModelName,
  safeJsonParse,
  CORS_HEADERS,
  errorResponse,
} from './utils.js';

const FINISH_REASON_MAP = {
  STOP: 'stop',
  MAX_TOKENS: 'length',
  SAFETY: 'content_filter',
  RECITATION: 'content_filter',
  BLOCKLIST: 'content_filter',
  PROHIBITED_CONTENT: 'content_filter',
  SPII: 'content_filter',
  MALFORMED_FUNCTION_CALL: 'stop',
};

const THINKING_BUDGET_MAP = {
  none: { thinkingBudget: 0 },
  low: { thinkingBudget: 1024, includeThoughts: true },
  medium: { thinkingBudget: 8192, includeThoughts: true },
  high: { thinkingBudget: 24576, includeThoughts: true },
};

function generateShortId(length = 24) {
  return crypto.randomUUID().replace(/-/g, '').slice(0, length);
}

/**
 * 递归清理 Gemini 不支持的 JSON Schema 字段（如 $schema、additionalProperties）
 */
function cleanJsonSchema(schema) {
  if (schema === null || schema === undefined) return schema;
  if (Array.isArray(schema)) {
    return schema.map((item) => cleanJsonSchema(item));
  }
  if (typeof schema !== 'object') {
    return schema;
  }

  const cleaned = {};
  for (const [key, value] of Object.entries(schema)) {
    if (key === '$schema' || key === 'additionalProperties' || key === '$id') {
      continue;
    }
    if (key === 'properties' && value && typeof value === 'object' && !Array.isArray(value)) {
      const cleanedProps = {};
      for (const [propName, propSchema] of Object.entries(value)) {
        cleanedProps[propName] = cleanJsonSchema(propSchema);
      }
      cleaned.properties = cleanedProps;
    } else if (
      key === 'items' ||
      key === 'anyOf' ||
      key === 'oneOf' ||
      key === 'allOf'
    ) {
      cleaned[key] = cleanJsonSchema(value);
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

/**
 * 将 OpenAI content（字符串或数组）转换为 Gemini parts 数组
 */
function convertContentPartsToGemini(content) {
  if (content === null || content === undefined) return [];
  if (typeof content === 'string') {
    return content.length > 0 ? [{ text: content }] : [];
  }
  if (!Array.isArray(content)) return [];

  const parts = [];
  for (const part of content) {
    if (!part || typeof part !== 'object') continue;

    if (part.type === 'text') {
      parts.push({ text: part.text ?? '' });
    } else if (part.type === 'image_url') {
      const imageUrl = typeof part.image_url === 'string' ? part.image_url : part.image_url?.url;
      if (typeof imageUrl === 'string' && imageUrl.startsWith('data:')) {
        const match = imageUrl.match(/^data:([^;,]+)(?:;[^,]*)?,(.*)$/s);
        if (match) {
          parts.push({
            inlineData: {
              mimeType: match[1],
              data: match[2],
            },
          });
        }
      } else if (part.image_url?.file_data || part.file_data) {
        parts.push({ fileData: part.image_url?.file_data || part.file_data });
      }
    } else if (part.type === 'file_data' && (part.file_data || part.fileData)) {
      parts.push({ fileData: part.file_data || part.fileData });
    }
  }

  return parts;
}

/**
 * 从 system / developer 消息中提取文本 parts
 */
function extractSystemTextParts(content) {
  if (typeof content === 'string') {
    return content.length > 0 ? [{ text: content }] : [];
  }
  if (Array.isArray(content)) {
    const parts = [];
    for (const part of content) {
      if (part?.type === 'text' && typeof part.text === 'string' && part.text.length > 0) {
        parts.push({ text: part.text });
      }
    }
    return parts;
  }
  return [];
}

/**
 * 将工具响应内容转为 Gemini functionResponse.response 所需的 JSON 对象
 */
function normalizeFunctionResponsePayload(content) {
  if (content && typeof content === 'object' && !Array.isArray(content)) {
    return content;
  }
  if (typeof content === 'string') {
    const parsed = safeJsonParse(content, undefined);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed;
    }
    return { result: parsed !== undefined ? parsed : content };
  }
  return { result: content ?? '' };
}

/**
 * OpenAI 消息数组转换为 Gemini system_instruction + contents（合并相邻同角色消息）
 */
function convertMessagesToGemini(messages = []) {
  const systemParts = [];
  const rawContents = [];
  const toolCallIdToName = new Map();

  for (const msg of messages) {
    if (!msg || typeof msg !== 'object') continue;
    const role = msg.role;

    // 累加所有 system 与 developer 消息，不互相覆盖
    if (role === 'system' || role === 'developer') {
      systemParts.push(...extractSystemTextParts(msg.content));
      continue;
    }

    if (role === 'assistant') {
      const parts = convertContentPartsToGemini(msg.content);

      if (Array.isArray(msg.tool_calls)) {
        for (const tc of msg.tool_calls) {
          const name = tc?.function?.name || tc?.name;
          if (!name) continue;
          if (tc.id) {
            toolCallIdToName.set(tc.id, name);
          }
          const rawArgs = tc?.function?.arguments;
          let parsedArgs = {};
          if (typeof rawArgs === 'string' && rawArgs.trim()) {
            const candidate = safeJsonParse(rawArgs, {});
            parsedArgs =
              candidate && typeof candidate === 'object' && !Array.isArray(candidate)
                ? candidate
                : {};
          } else if (rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)) {
            parsedArgs = rawArgs;
          }
          parts.push({ functionCall: { name, args: parsedArgs } });
        }
      } else if (msg.function_call?.name) {
        const name = msg.function_call.name;
        const rawArgs = msg.function_call.arguments;
        const parsedArgs =
          typeof rawArgs === 'string' ? safeJsonParse(rawArgs, {}) : (rawArgs || {});
        parts.push({
          functionCall: {
            name,
            args:
              parsedArgs && typeof parsedArgs === 'object' && !Array.isArray(parsedArgs)
                ? parsedArgs
                : {},
          },
        });
      }

      if (parts.length > 0) {
        rawContents.push({ role: 'model', parts });
      }
      continue;
    }

    if (role === 'tool' || role === 'function') {
      const name =
        msg.name ||
        (msg.tool_call_id ? toolCallIdToName.get(msg.tool_call_id) : '') ||
        'unknown_function';
      rawContents.push({
        role: 'user',
        parts: [
          {
            functionResponse: {
              name,
              response: normalizeFunctionResponsePayload(msg.content),
            },
          },
        ],
      });
      continue;
    }

    // 默认视为 user 消息
    const parts = convertContentPartsToGemini(msg.content);
    if (parts.length > 0) {
      rawContents.push({ role: 'user', parts });
    }
  }

  // 合并相邻同角色消息（满足 Gemini user/model 交替要求，兼容并行多工具回传）
  const contents = [];
  for (const turn of rawContents) {
    const prev = contents[contents.length - 1];
    if (prev && prev.role === turn.role) {
      prev.parts.push(...turn.parts);
    } else {
      contents.push({ role: turn.role, parts: [...turn.parts] });
    }
  }

  return {
    systemInstruction: systemParts.length > 0 ? { parts: systemParts } : null,
    contents,
  };
}

/**
 * 转换 OpenAI Chat Completions 请求为 Gemini generateContent 请求
 */
export function convertOpenAIToGemini(openaiRequest) {
  const { systemInstruction, contents } = convertMessagesToGemini(openaiRequest?.messages || []);
  const geminiRequest = { contents };

  if (systemInstruction) {
    geminiRequest.system_instruction = systemInstruction;
  }

  // 转换 tools
  if (Array.isArray(openaiRequest?.tools) && openaiRequest.tools.length > 0) {
    const functionDeclarations = [];
    for (const tool of openaiRequest.tools) {
      const fn = tool?.type === 'function' ? tool.function : tool;
      if (!fn?.name) continue;
      const decl = { name: fn.name };
      if (fn.description) decl.description = fn.description;
      if (fn.parameters && typeof fn.parameters === 'object') {
        decl.parameters = cleanJsonSchema(fn.parameters);
      }
      functionDeclarations.push(decl);
    }
    if (functionDeclarations.length > 0) {
      geminiRequest.tools = [{ functionDeclarations }];
    }
  }

  // 转换 tool_choice
  if (openaiRequest?.tool_choice !== undefined) {
    const tc = openaiRequest.tool_choice;
    if (tc === 'none') {
      geminiRequest.toolConfig = { functionCallingConfig: { mode: 'NONE' } };
    } else if (tc === 'auto') {
      geminiRequest.toolConfig = { functionCallingConfig: { mode: 'AUTO' } };
    } else if (tc === 'required') {
      geminiRequest.toolConfig = { functionCallingConfig: { mode: 'ANY' } };
    } else if (tc && typeof tc === 'object' && tc.function?.name) {
      geminiRequest.toolConfig = {
        functionCallingConfig: {
          mode: 'ANY',
          allowedFunctionNames: [tc.function.name],
        },
      };
    }
  }

  // 转换 generationConfig
  const generationConfig = {};

  if (openaiRequest?.temperature !== undefined) {
    generationConfig.temperature = openaiRequest.temperature;
  }
  const maxTokens =
    openaiRequest?.max_completion_tokens !== undefined
      ? openaiRequest.max_completion_tokens
      : openaiRequest?.max_tokens;
  if (maxTokens !== undefined) {
    generationConfig.maxOutputTokens = maxTokens;
  }
  if (openaiRequest?.top_p !== undefined) {
    generationConfig.topP = openaiRequest.top_p;
  }
  if (openaiRequest?.stop !== undefined && openaiRequest.stop !== null) {
    generationConfig.stopSequences = Array.isArray(openaiRequest.stop)
      ? openaiRequest.stop
      : [openaiRequest.stop];
  }
  if (openaiRequest?.presence_penalty !== undefined) {
    generationConfig.presencePenalty = openaiRequest.presence_penalty;
  }
  if (openaiRequest?.frequency_penalty !== undefined) {
    generationConfig.frequencyPenalty = openaiRequest.frequency_penalty;
  }
  if (openaiRequest?.seed !== undefined) {
    generationConfig.seed = openaiRequest.seed;
  }
  if (openaiRequest?.n !== undefined) {
    generationConfig.candidateCount = openaiRequest.n;
  }

  // 转换 response_format
  const responseFormat = openaiRequest?.response_format;
  if (responseFormat && typeof responseFormat === 'object') {
    if (responseFormat.type === 'json_object') {
      generationConfig.responseMimeType = 'application/json';
    } else if (responseFormat.type === 'json_schema') {
      generationConfig.responseMimeType = 'application/json';
      if (responseFormat.json_schema?.schema) {
        generationConfig.responseSchema = cleanJsonSchema(responseFormat.json_schema.schema);
      }
    }
  }

  // 转换 reasoning_effort -> thinkingConfig
  if (openaiRequest?.reasoning_effort && typeof openaiRequest.reasoning_effort === 'string') {
    const effort = openaiRequest.reasoning_effort.toLowerCase();
    if (THINKING_BUDGET_MAP[effort]) {
      generationConfig.thinkingConfig = { ...THINKING_BUDGET_MAP[effort] };
    }
  }

  if (Object.keys(generationConfig).length > 0) {
    geminiRequest.generationConfig = generationConfig;
  }

  // 安全设置：标准 4 类禁用拦截（省略 CIVIC_INTEGRITY 以防部分模型报错）
  geminiRequest.safetySettings = [
    { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_NONE' },
    { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_NONE' },
    { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_NONE' },
    { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_NONE' },
  ];

  return geminiRequest;
}

/**
 * 转换 usageMetadata 为 OpenAI usage 对象
 */
function convertUsageMetadata(usageMetadata) {
  const promptTokens = usageMetadata?.promptTokenCount || 0;
  const candidateTokens = usageMetadata?.candidatesTokenCount || 0;
  const thoughtsTokens = usageMetadata?.thoughtsTokenCount || 0;
  const cachedTokens = usageMetadata?.cachedContentTokenCount || 0;
  const completionTokens = candidateTokens + thoughtsTokens;
  const totalTokens = usageMetadata?.totalTokenCount || promptTokens + completionTokens;

  const usage = {
    prompt_tokens: promptTokens,
    completion_tokens: completionTokens,
    total_tokens: totalTokens,
  };

  if (cachedTokens > 0 || thoughtsTokens > 0) {
    usage.prompt_tokens_details = {
      ...(cachedTokens > 0 ? { cached_tokens: cachedTokens } : {}),
      ...(thoughtsTokens > 0 ? { thought_tokens: thoughtsTokens } : {}),
    };
  }
  if (thoughtsTokens > 0) {
    usage.completion_tokens_details = {
      reasoning_tokens: thoughtsTokens,
    };
  }

  return usage;
}

/**
 * 转换 Gemini 响应为 OpenAI Chat Completions 格式（非流式）
 */
export function convertGeminiToOpenAI(geminiResponse, model) {
  let content = '';
  let reasoningContent = '';
  const toolCalls = [];

  const candidate = geminiResponse?.candidates?.[0];
  const parts = candidate?.content?.parts;

  if (Array.isArray(parts)) {
    for (const part of parts) {
      if (!part) continue;
      if (part.thought === true) {
        if (typeof part.text === 'string') {
          reasoningContent += part.text;
        }
      } else if (part.functionCall && part.functionCall.name) {
        toolCalls.push({
          id: `call_${generateShortId(20)}`,
          type: 'function',
          function: {
            name: part.functionCall.name,
            arguments: JSON.stringify(part.functionCall.args ?? {}),
          },
        });
      } else if (typeof part.text === 'string') {
        content += part.text;
      }
    }
  }

  const rawFinish = candidate?.finishReason;
  let finishReason = FINISH_REASON_MAP[rawFinish] || 'stop';
  if (toolCalls.length > 0 && (!rawFinish || rawFinish === 'STOP')) {
    finishReason = 'tool_calls';
  }

  const message = {
    role: 'assistant',
    content: toolCalls.length > 0 && !content ? null : content,
  };

  if (reasoningContent) {
    message.reasoning_content = reasoningContent;
  }
  if (toolCalls.length > 0) {
    message.tool_calls = toolCalls;
  }

  return {
    id: `chatcmpl-${generateShortId(24)}`,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model: model || geminiResponse?.modelVersion || '',
    choices: [
      {
        index: 0,
        message,
        finish_reason: finishReason,
      },
    ],
    usage: convertUsageMetadata(geminiResponse?.usageMetadata),
  };
}

/**
 * 强健的 SSE 行解析流：处理任意分块边界、\r\n、\r、\n、多行 data 以及 EOF 残留
 */
function createSSEParserStream() {
  let buffer = '';
  let eventDataLines = [];

  const emitEvent = (controller) => {
    if (eventDataLines.length > 0) {
      const payload = eventDataLines.join('\n');
      eventDataLines = [];
      if (payload && payload !== '[DONE]') {
        controller.enqueue(payload);
      }
    }
  };

  return new TransformStream({
    transform(chunk, controller) {
      buffer += chunk;

      let lineEnd;
      while ((lineEnd = buffer.search(/\r\n|\n|\r/)) !== -1) {
        // 如果 chunk 末尾恰好是单个 \r，等待下一个 chunk 再判断是否构成 \r\n
        if (buffer[lineEnd] === '\r' && lineEnd === buffer.length - 1) {
          break;
        }

        const line = buffer.slice(0, lineEnd);
        const sepLen = buffer[lineEnd] === '\r' && buffer[lineEnd + 1] === '\n' ? 2 : 1;
        buffer = buffer.slice(lineEnd + sepLen);

        if (line === '') {
          emitEvent(controller);
        } else if (line.startsWith('data:')) {
          const val = line.slice(5);
          eventDataLines.push(val.startsWith(' ') ? val.slice(1) : val);
        }
      }
    },
    flush(controller) {
      if (buffer.length > 0) {
        const line = buffer.replace(/\r$/, '');
        buffer = '';
        if (line.startsWith('data:')) {
          const val = line.slice(5);
          eventDataLines.push(val.startsWith(' ') ? val.slice(1) : val);
        }
      }
      emitEvent(controller);
    },
  });
}

function formatSSEChunk(obj) {
  obj.created = Math.floor(Date.now() / 1000);
  return `data: ${JSON.stringify(obj)}\n\n`;
}

/**
 * Gemini SSE JSON -> OpenAI Chat Completion Chunk SSE 转换流
 */
function createOpenAIStreamTransformer({ model, chatId, streamIncludeUsage, onFinish }) {
  const roleSent = {};
  const toolCallCounter = {};
  const sawToolCalls = {};
  let lastUsage = null;
  let lastModel = model;

  return new TransformStream({
    transform(line, controller) {
      const data = safeJsonParse(line, null);
      if (!data || typeof data !== 'object') {
        Logger.warn('跳过无法解析的 Gemini SSE 数据行:', String(line).slice(0, 200));
        return;
      }

      if (data.usageMetadata) {
        lastUsage = data.usageMetadata;
      }
      if (data.modelVersion) {
        lastModel = data.modelVersion;
      }

      if (!Array.isArray(data.candidates) || data.candidates.length === 0) {
        return;
      }

      for (const candidate of data.candidates) {
        if (!candidate) continue;
        const index = candidate.index || 0;
        const parts = candidate.content?.parts;

        let reasoningText = '';
        let contentText = '';
        const functionCalls = [];

        if (Array.isArray(parts)) {
          for (const part of parts) {
            if (!part) continue;
            if (part.thought === true) {
              if (typeof part.text === 'string') {
                reasoningText += part.text;
              }
            } else if (part.functionCall && part.functionCall.name) {
              functionCalls.push(part.functionCall);
            } else if (typeof part.text === 'string') {
              contentText += part.text;
            }
          }
        }

        // 首个块先发送 role
        if (!roleSent[index]) {
          controller.enqueue(
            formatSSEChunk({
              id: chatId,
              object: 'chat.completion.chunk',
              model: lastModel,
              choices: [
                {
                  index,
                  delta: { role: 'assistant', content: '' },
                  finish_reason: null,
                },
              ],
            })
          );
          roleSent[index] = true;
        }

        if (reasoningText) {
          controller.enqueue(
            formatSSEChunk({
              id: chatId,
              object: 'chat.completion.chunk',
              model: lastModel,
              choices: [
                {
                  index,
                  delta: { reasoning_content: reasoningText },
                  finish_reason: null,
                },
              ],
            })
          );
        }

        if (contentText) {
          controller.enqueue(
            formatSSEChunk({
              id: chatId,
              object: 'chat.completion.chunk',
              model: lastModel,
              choices: [
                {
                  index,
                  delta: { content: contentText },
                  finish_reason: null,
                },
              ],
            })
          );
        }

        if (functionCalls.length > 0) {
          sawToolCalls[index] = true;
          if (toolCallCounter[index] === undefined) toolCallCounter[index] = 0;

          const toolCallsDelta = functionCalls.map((fc) => ({
            index: toolCallCounter[index]++,
            id: `call_${generateShortId(20)}`,
            type: 'function',
            function: {
              name: fc.name,
              arguments: JSON.stringify(fc.args ?? {}),
            },
          }));

          controller.enqueue(
            formatSSEChunk({
              id: chatId,
              object: 'chat.completion.chunk',
              model: lastModel,
              choices: [
                {
                  index,
                  delta: { tool_calls: toolCallsDelta },
                  finish_reason: null,
                },
              ],
            })
          );
        }

        if (candidate.finishReason) {
          const rawFinish = candidate.finishReason;
          let finishReason = FINISH_REASON_MAP[rawFinish] || 'stop';
          if (sawToolCalls[index] && rawFinish === 'STOP') {
            finishReason = 'tool_calls';
          }

          controller.enqueue(
            formatSSEChunk({
              id: chatId,
              object: 'chat.completion.chunk',
              model: lastModel,
              choices: [
                {
                  index,
                  delta: {},
                  finish_reason: finishReason,
                },
              ],
            })
          );
        }
      }
    },
    flush(controller) {
      if (streamIncludeUsage && lastUsage) {
        controller.enqueue(
          formatSSEChunk({
            id: chatId,
            object: 'chat.completion.chunk',
            model: lastModel,
            choices: [],
            usage: convertUsageMetadata(lastUsage),
          })
        );
      }
      controller.enqueue('data: [DONE]\n\n');
      if (typeof onFinish === 'function') {
        const u = convertUsageMetadata(lastUsage);
        return onFinish({
          promptTokens: u.prompt_tokens || 0,
          completionTokens: u.completion_tokens || 0,
          totalTokens: u.total_tokens || 0,
        });
      }
    },
  });
}

/**
 * 转发 OpenAI 聊天补全请求到 Gemini API（自动轮换 Key + 冷却 + 重试）
 */
export async function forwardChatCompletion(env, ctx, pool, reqBody) {
  const modelName = normalizeModelName(reqBody?.model);
  if (!modelName) {
    return errorResponse('缺少 model 参数', ERROR_TYPES.INVALID_REQUEST, HTTP_STATUS.BAD_REQUEST);
  }

  const isStreaming = reqBody.stream === true;
  const geminiRequest = convertOpenAIToGemini(reqBody);
  const action = isStreaming ? 'streamGenerateContent' : 'generateContent';
  const geminiUrl = `${API_BASE_URL}/v1beta/models/${encodeURIComponent(modelName)}:${action}${isStreaming ? '?alt=sse' : ''}`;

  return executeWithFailover({
    env,
    ctx,
    pool,
    modelName,
    responseFormat: 'openai',
    protocol: 'openai',
    isStream: isStreaming,
    executeAttempt: async (keyObj, meta = {}) => {
      const geminiResponse = await fetch(geminiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': keyObj.key,
        },
        body: JSON.stringify(geminiRequest),
      });

      // 非 2xx 原样交回 failover.js 分类、冷却与切 Key 重试
      if (!geminiResponse.ok) {
        return geminiResponse;
      }

      if (isStreaming) {
        const chatId = `chatcmpl-${generateShortId(24)}`;
        const startedAt = meta.startedAt || Date.now();
        const attempts = meta.attempts || 1;
        const transformedStream = geminiResponse.body
          .pipeThrough(new TextDecoderStream())
          .pipeThrough(createSSEParserStream())
          .pipeThrough(
            createOpenAIStreamTransformer({
              model: modelName,
              chatId,
              streamIncludeUsage: Boolean(reqBody.stream_options?.include_usage),
              onFinish: (usage) => {
                const p = recordRequestOutcome(env, {
                  poolId: pool.id,
                  keyId: keyObj.id,
                  model: modelName,
                  protocol: 'openai',
                  isStream: true,
                  attempts,
                  latencyMs: Date.now() - startedAt,
                  success: true,
                  statusCode: geminiResponse.status,
                  promptTokens: usage.promptTokens,
                  completionTokens: usage.completionTokens,
                  totalTokens: usage.totalTokens,
                }).catch(() => {});
                if (ctx && typeof ctx.waitUntil === 'function') {
                  ctx.waitUntil(p);
                  return undefined;
                }
                return p;
              },
            })
          )
          .pipeThrough(new TextEncoderStream());

        return {
          response: new Response(transformedStream, {
            status: HTTP_STATUS.OK,
            headers: {
              'Content-Type': 'text/event-stream; charset=utf-8',
              'Cache-Control': 'no-cache',
              Connection: 'keep-alive',
              ...CORS_HEADERS,
            },
          }),
          deferStats: true,
        };
      }

      // 非流式：先读 text 再安全解析，避免 HTML/纯文本 502/503 抛错
      const rawText = await geminiResponse.text();
      const geminiData = safeJsonParse(rawText, null);
      if (!geminiData || typeof geminiData !== 'object') {
        return new Response(rawText || '上游返回了无效 JSON', {
          status: HTTP_STATUS.BAD_GATEWAY,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            ...CORS_HEADERS,
          },
        });
      }

      const openaiResponse = convertGeminiToOpenAI(geminiData, modelName);
      return {
        response: new Response(JSON.stringify(openaiResponse), {
          status: HTTP_STATUS.OK,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            ...CORS_HEADERS,
          },
        }),
        usage: {
          promptTokens: openaiResponse.usage.prompt_tokens || 0,
          completionTokens: openaiResponse.usage.completion_tokens || 0,
          totalTokens: openaiResponse.usage.total_tokens || 0,
        },
      };
    },
  });
}

/**
 * 转发 OpenAI Embeddings 请求到 Gemini API（支持单条与批量 batchEmbedContents）
 */
export async function forwardEmbedding(env, ctx, pool, reqBody) {
  const model = normalizeModelName(reqBody?.model || 'text-embedding-004');
  const isBatch = Array.isArray(reqBody?.input);

  const action = isBatch ? 'batchEmbedContents' : 'embedContent';
  const geminiUrl = `${API_BASE_URL}/v1beta/models/${encodeURIComponent(model)}:${action}`;

  const geminiRequest = isBatch
    ? {
        requests: reqBody.input.map((text) => ({
          model: `models/${model}`,
          content: {
            parts: [{ text: String(text ?? '') }],
          },
        })),
      }
    : {
        model: `models/${model}`,
        content: {
          parts: [{ text: String(reqBody?.input ?? '') }],
        },
      };

  return executeWithFailover({
    env,
    ctx,
    pool,
    modelName: model,
    responseFormat: 'openai',
    executeAttempt: async (keyObj) => {
      const geminiResponse = await fetch(geminiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': keyObj.key,
        },
        body: JSON.stringify(geminiRequest),
      });

      if (!geminiResponse.ok) {
        return geminiResponse;
      }

      const rawText = await geminiResponse.text();
      const geminiData = safeJsonParse(rawText, null);
      if (!geminiData || typeof geminiData !== 'object') {
        return new Response(rawText || '上游返回了无效 JSON', {
          status: HTTP_STATUS.BAD_GATEWAY,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            ...CORS_HEADERS,
          },
        });
      }

      const embeddings = isBatch
        ? (geminiData.embeddings || [])
        : (geminiData.embedding ? [geminiData.embedding] : []);

      const openaiResponse = {
        object: 'list',
        data: embeddings.map((emb, index) => ({
          object: 'embedding',
          embedding: emb?.values || [],
          index,
        })),
        model,
        usage: {
          prompt_tokens: 0,
          total_tokens: 0,
        },
      };

      return {
        response: new Response(JSON.stringify(openaiResponse), {
          status: HTTP_STATUS.OK,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            ...CORS_HEADERS,
          },
        }),
      };
    },
  });
}
