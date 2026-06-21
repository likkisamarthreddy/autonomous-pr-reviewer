import { GoogleGenAI } from '@google/genai';

export interface LLMService {
  generateTest(sourceCode: string, fileName: string): Promise<string>;
  proposeFix(sourceCode: string, testErrorOutput: string): Promise<string>;
}

export class GeminiLLMService implements LLMService {
  private ai: GoogleGenAI;

  constructor() {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY environment variable is missing.");
    }
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }

  async generateTest(sourceCode: string, fileName: string): Promise<string> {
    console.log("[GeminiLLM] Analyzing source code and generating edge-case tests...");
    
    // We assume the test runs from `ai_temp/`, so we need to step back to the root to import the file
    const importPath = '../' + fileName.replace(/\.ts$/, '');

    const prompt = `
You are an expert test engineer. I will provide you with a TypeScript source code file.
Your job is to write a Jest test suite for it that focuses on finding edge cases that the developer might have missed.

Source Code:
\`\`\`typescript
${sourceCode}
\`\`\`

Requirements:
1. Output ONLY the raw TypeScript test code. Do not include markdown formatting or backticks.
2. The test must import the function from '${importPath}'.
3. Use Jest's \`describe\`, \`it\`, and \`expect\` blocks.
    `;

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const text = response.text || '';
    // Strip markdown formatting if the LLM still includes it
    return text.replace(/```typescript/g, '').replace(/```/g, '').trim();
  }

  async proposeFix(sourceCode: string, testErrorOutput: string): Promise<string> {
    console.log("[GeminiLLM] Analyzing test failure and proposing fix...");
    
    const prompt = `
You are an expert developer. I ran a Jest test suite against my source code, and it failed.
I need you to fix the source code so that the tests pass.

Original Source Code:
\`\`\`typescript
${sourceCode}
\`\`\`

Test Failure Output:
\`\`\`
${testErrorOutput}
\`\`\`

Requirements:
1. Output ONLY the fixed raw TypeScript source code. Do not include markdown formatting or backticks.
2. Do not include any explanations. Just the code.
    `;

    const response = await this.ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    const text = response.text || '';
    return text.replace(/```typescript/g, '').replace(/```/g, '').trim();
  }
}
