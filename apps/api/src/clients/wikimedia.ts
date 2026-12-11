import type { LayeredCache } from '../cache/layeredCache';
import { APP_CONFIG } from '../config';
import { fetchJsonWithTimeout } from './http';

export interface MediaEnrichment {
  imageUrl?: string;
  description?: string;
}

interface WikipediaSummaryResponse {
  extract?: string;
  thumbnail?: { source?: string };
  originalimage?: { source?: string };
}

interface CommonsImageInfoResponse {
  query?: {
    pages?: Record<
      string,
      {
        imageinfo?: Array<{ thumburl?: string; url?: string }>;
      }
    >;
  };
}

export interface IMediaEnricher {
  enrichFromOsmTags(tags: Record<string, string>): Promise<MediaEnrichment>;
}

export class WikimediaClient implements IMediaEnricher {
  constructor(private readonly cache: LayeredCache) {}

  async enrichFromOsmTags(tags: Record<string, string>): Promise<MediaEnrichment> {
    const result: MediaEnrichment = {};

    if (tags.description && tags.description.trim().length > 0) {
      result.description = tags.description.trim();
    }

    // 1. Прямая ссылка на валидное фото из Wikimedia (если указана в OSM)
    if (
      tags.image &&
      (tags.image.startsWith('https://upload.wikimedia.org/') ||
        tags.image.startsWith('https://commons.wikimedia.org/'))
    ) {
      result.imageUrl = tags.image;
    }

    // 2. Тег wikipedia (например, "ru:Музей современного искусства")
    if (tags.wikipedia) {
      const wikiData = await this.fetchWikipediaSummary(tags.wikipedia);
      if (wikiData?.imageUrl && !result.imageUrl) {
        result.imageUrl = wikiData.imageUrl;
      }
      if (wikiData?.description && !result.description) {
        result.description = wikiData.description;
      }
    }

    // 3. Тег wikimedia_commons (например, "File:Example.jpg")
    if (!result.imageUrl && tags.wikimedia_commons?.startsWith('File:')) {
      const commonsUrl = await this.fetchCommonsImage(tags.wikimedia_commons);
      if (commonsUrl) {
        result.imageUrl = commonsUrl;
      }
    }

    return result;
  }

  private async fetchWikipediaSummary(wikiTag: string): Promise<MediaEnrichment | null> {
    const colonIdx = wikiTag.indexOf(':');
    const lang = colonIdx > 0 ? wikiTag.slice(0, colonIdx).trim() : 'ru';
    const title = colonIdx > 0 ? wikiTag.slice(colonIdx + 1).trim() : wikiTag.trim();
    if (!title) return null;

    const cacheKey = `wiki:v1:${lang}:${title}`;
    const cached = await this.cache.get<MediaEnrichment>(cacheKey);
    if (cached) return cached;

    try {
      const encoded = encodeURIComponent(title.replace(/ /g, '_'));
      const url = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encoded}`;
      const data = await fetchJsonWithTimeout<WikipediaSummaryResponse>(url, {
        timeoutMs: APP_CONFIG.timeoutsMs.wikimedia,
      });

      const enrichment: MediaEnrichment = {
        imageUrl: data.thumbnail?.source ?? data.originalimage?.source,
        description: data.extract ? data.extract.slice(0, 220).trim() : undefined,
      };
      await this.cache.set(cacheKey, enrichment, APP_CONFIG.cacheTtlMs.wikimedia);
      return enrichment;
    } catch {
      return null;
    }
  }

  private async fetchCommonsImage(fileTitle: string): Promise<string | undefined> {
    const cacheKey = `commons:v1:${fileTitle}`;
    const cached = await this.cache.get<string>(cacheKey);
    if (cached) return cached;

    try {
      const params = new URLSearchParams({
        action: 'query',
        titles: fileTitle,
        prop: 'imageinfo',
        iiprop: 'url',
        iiurlwidth: '800',
        format: 'json',
      });
      const url = `https://commons.wikimedia.org/w/api.php?${params.toString()}`;
      const data = await fetchJsonWithTimeout<CommonsImageInfoResponse>(url, {
        timeoutMs: APP_CONFIG.timeoutsMs.wikimedia,
      });

      const pages = data.query?.pages;
      const firstPage = pages ? Object.values(pages)[0] : undefined;
      const imgUrl = firstPage?.imageinfo?.[0]?.thumburl ?? firstPage?.imageinfo?.[0]?.url;
      if (imgUrl) {
        await this.cache.set(cacheKey, imgUrl, APP_CONFIG.cacheTtlMs.wikimedia);
      }
      return imgUrl;
    } catch {
      return undefined;
    }
  }
}
