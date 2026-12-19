// ==================== 模型动态获取模块 ====================
// 通过 Gemini API 动态获取可用模型列表并带实例级缓存

import { API_BASE_URL, MODEL_CACHE_TTL, ALL_GEMINI_MODELS } from './constants.js';
import { Logger } from './utils.js';

let modelListCache = {
  models: null,
  timestamp: 0,
  ttl: MODEL_CACHE_TTL,
};

export async function fetchGeminiModels(apiKey) {
  try {
    const url = `${API_BASE_URL}/v1beta/models`;
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      Logger.warn(`获取模型列表失败: ${response.status} - ${errorText.slice(0, 200)}`);
      return null;
    }

    const data = await response.json();
    if (!data.models || !Array.isArray(data.models)) {
      return null;
    }

    const models = data.models
      .filter(model =>
        Array.isArray(model.supportedGenerationMethods) &&
        (model.supportedGenerationMethods.includes('generateContent') ||
          model.supportedGenerationMethods.includes('embedContent'))
      )
      .map(model => {
        const modelName = model.name.replace(/^models\//, '');
        return {
          id: modelName,
          name: model.name,
          displayName: model.displayName || modelName,
          description: model.description || '',
          inputTokenLimit: model.inputTokenLimit || 0,
          outputTokenLimit: model.outputTokenLimit || 0,
          supportedGenerationMethods: model.supportedGenerationMethods || [],
        };
      });

    Logger.info(`成功获取 ${models.length} 个 Gemini 模型`);
    return models;
  } catch (error) {
    Logger.warn('获取模型列表异常:', error.message);
    return null;
  }
}

export async function getGeminiModels(apiKey, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && modelListCache.models && (now - modelListCache.timestamp < modelListCache.ttl)) {
    return modelListCache.models;
  }
  const models = await fetchGeminiModels(apiKey);
  if (models && models.length > 0) {
    modelListCache.models = models;
    modelListCache.timestamp = now;
  }
  return models;
}

export async function getGeminiModelsFromPool(apiKeys, forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && modelListCache.models && (now - modelListCache.timestamp < modelListCache.ttl)) {
    return modelListCache.models;
  }

  // Try up to 5 keys so we don't stall on a huge exhausted pool
  const limit = Math.min(apiKeys.length, 5);
  for (let i = 0; i < limit; i++) {
    const models = await getGeminiModels(apiKeys[i], true);
    if (models && models.length > 0) {
      return models;
    }
  }

  if (modelListCache.models && modelListCache.models.length > 0) {
    return modelListCache.models;
  }

  // Static fallback list
  return ALL_GEMINI_MODELS.map(id => ({
    id,
    name: `models/${id}`,
    displayName: id,
    description: '',
    supportedGenerationMethods: ['generateContent'],
  }));
}

export function isValidModel(modelId, models = null) {
  const modelList = models || modelListCache.models;
  if (!modelList || modelList.length === 0) return true;
  return modelList.some(m => m.id === modelId);
}

export function clearModelCache() {
  modelListCache.models = null;
  modelListCache.timestamp = 0;
}

export function getModelCacheStatus() {
  const now = Date.now();
  const age = modelListCache.models ? now - modelListCache.timestamp : null;
  const isValid = age !== null && age < modelListCache.ttl;
  return {
    hasCachedModels: modelListCache.models !== null,
    modelCount: modelListCache.models ? modelListCache.models.length : 0,
    cacheAge: age,
    ttl: modelListCache.ttl,
    isValid,
  };
}
