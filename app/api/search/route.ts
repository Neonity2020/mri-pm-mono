import { source } from '@/lib/source';
import { createFromSource } from 'fumadocs-core/search/server';
import { createTokenizer as createMandarinTokenizer } from '@orama/tokenizers/mandarin';

// 创建中英混合分词器
function createMixedTokenizer() {
  const chineseTokenizer = createMandarinTokenizer();
  const chineseSegmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' });
  
  // 判断是否为中文字符
  const isChinese = (char: string) => /[\u4e00-\u9fff]/.test(char);
  
  // 英文分词（按单词分词）
  const tokenizeEnglish = (text: string): string[] => {
    // 匹配英文单词和数字
    const tokens: string[] = [];
    // 使用正则表达式匹配英文单词、数字和连字符连接的单词
    const words = text.match(/[a-zA-Z0-9]+(?:'[a-zA-Z]+)?/g) || [];
    for (const word of words) {
      const lowerWord = word.toLowerCase();
      if (lowerWord.length > 0) {
        tokens.push(lowerWord);
      }
    }
    return tokens;
  };
  
  // 中文分词
  const tokenizeChinese = (text: string): string[] => {
    const segments = chineseSegmenter.segment(text);
    const tokens: string[] = [];
    for (const segment of segments) {
      if (segment.isWordLike && segment.segment.trim()) {
        tokens.push(segment.segment);
      }
    }
    return tokens;
  };
  
  // 混合分词函数
  const mixedTokenize = (input: string): string[] => {
    if (typeof input !== 'string') {
      return [input];
    }
    
    const tokens: string[] = [];
    let currentSegment = '';
    let isCurrentlyChinese = false;
    
    // 按字符遍历，检测语言切换
    for (let i = 0; i < input.length; i++) {
      const char = input[i];
      const charIsChinese = isChinese(char);
      
      // 检测语言切换
      if (i > 0 && charIsChinese !== isCurrentlyChinese && currentSegment.trim()) {
        // 处理之前的段落
        if (isCurrentlyChinese) {
          tokens.push(...tokenizeChinese(currentSegment));
        } else {
          tokens.push(...tokenizeEnglish(currentSegment));
        }
        currentSegment = '';
      }
      
      currentSegment += char;
      isCurrentlyChinese = charIsChinese;
    }
    
    // 处理最后一段
    if (currentSegment.trim()) {
      if (isCurrentlyChinese) {
        tokens.push(...tokenizeChinese(currentSegment));
      } else {
        tokens.push(...tokenizeEnglish(currentSegment));
      }
    }
    
    // 去重并过滤空字符串
    return Array.from(new Set(tokens.filter(t => t.length > 0)));
  };
  
  // 创建混合分词器，基于中文分词器的结构
  const mixedTokenizer = chineseTokenizer;
  
  // 重写 tokenize 方法
  const originalTokenize = mixedTokenizer.tokenize;
  mixedTokenizer.tokenize = function (this: any, raw: string, language?: string, prop?: string, withCache?: boolean): string[] {
    if (typeof raw !== 'string') {
      return [raw];
    }
    
    // 如果该属性需要跳过分词，使用原始方法
    if (prop && this?.tokenizeSkipProperties?.has(prop)) {
      return originalTokenize.call(this, raw, language, prop, withCache);
    }
    
    // 使用混合分词
    const tokens = mixedTokenize(raw);
    
    // 标准化 tokens
    const normalizedTokens = tokens.map(token => {
      if (this?.normalizeToken) {
        return this.normalizeToken.call(this, prop || '', token);
      }
      return token.toLowerCase();
    });
    
    // 去重
    const uniqueTokens = this?.allowDuplicates 
      ? normalizedTokens
      : Array.from(new Set(normalizedTokens));
    
    return uniqueTokens.filter(t => t && t.length > 0);
  };
  
  mixedTokenizer.language = 'mixed';
  
  return mixedTokenizer;
}

export const { GET } = createFromSource(source, {
  // 默认配置：使用中英混合分词器
  components: {
    tokenizer: createMixedTokenizer(),
  },
  search: {
    threshold: 0,
    tolerance: 0,
  },
  localeMap: {
    // 中文搜索：使用中文分词器
    cn: {
      components: {
        tokenizer: createMandarinTokenizer(),
      },
      search: {
        threshold: 0,
        tolerance: 0,
      },
    },
    // 英文搜索：不指定 tokenizer，使用默认的英文分词
    en: {
      search: {
        threshold: 0,
        tolerance: 0,
      },
    },
  },
});
