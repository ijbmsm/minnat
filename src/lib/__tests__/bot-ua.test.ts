import { describe, it, expect } from 'vitest';
import { classifyBot, pathSection } from '../bot-ua';

describe('classifyBot', () => {
  it('주요 검색·AI 봇을 알아본다', () => {
    expect(classifyBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')).toBe('Googlebot');
    expect(classifyBot('Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)')).toBe('Yeti');
    expect(classifyBot('Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)')).toBe('bingbot');
    expect(classifyBot('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)')).toBe('GPTBot');
    expect(classifyBot('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)')).toBe('ClaudeBot');
    expect(classifyBot('Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)')).toBe('PerplexityBot');
  });

  it('구체적인 이름을 먼저 고른다', () => {
    expect(classifyBot('Mozilla/5.0 (compatible; Google-InspectionTool/1.0; Googlebot)')).toBe('Google-InspectionTool');
    expect(classifyBot('Mozilla/5.0 (compatible; OAI-SearchBot/1.0; +https://openai.com/searchbot)')).toBe('OAI-SearchBot');
  });

  it('사람 브라우저와 빈 값은 null', () => {
    expect(classifyBot('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1')).toBeNull();
    expect(classifyBot('')).toBeNull();
    expect(classifyBot(null)).toBeNull();
  });
});

describe('pathSection', () => {
  it('첫 경로 조각을 돌려준다', () => {
    expect(pathSection('/issues/abc')).toBe('issues');
    expect(pathSection('/sitemap.xml')).toBe('sitemap.xml');
    expect(pathSection('/')).toBe('home');
  });
});
