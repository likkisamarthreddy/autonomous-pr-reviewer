import * as core from '@actions/core';
import * as github from '@actions/github';
import * as fs from 'fs';
import * as path from 'path';
import { GeminiLLMService } from './llm';
import { runGeneratedTest } from './runner';

async function run(): Promise<void> {
  try {
    const token = core.getInput('github_token');
    const geminiKey = core.getInput('gemini_api_key');
    process.env.GEMINI_API_KEY = geminiKey; // Provide it to GeminiLLMService

    const octokit = github.getOctokit(token);
    const context = github.context;

    if (!context.payload.pull_request) {
      core.info('This action only runs on pull requests.');
      return;
    }

    const prNumber = context.payload.pull_request.number;
    const owner = context.repo.owner;
    const repo = context.repo.repo;

    core.info(`Fetching files changed in PR #${prNumber}...`);

    const { data: files } = await octokit.rest.pulls.listFiles({
      owner,
      repo,
      pull_number: prNumber,
    });

    const tsFiles = files.filter(f => f.filename.endsWith('.ts') && !f.filename.includes('.spec.ts'));

    if (tsFiles.length === 0) {
      core.info('No TypeScript source files changed. Exiting.');
      return;
    }

    const llm = new GeminiLLMService();
    let commentBody = '## Autonomous PR Reviewer Results\n\n';

    for (const file of tsFiles) {
      core.info(`Analyzing file: ${file.filename}`);
      commentBody += `### \`${file.filename}\`\n`;
      
      const absolutePath = path.resolve(process.env.GITHUB_WORKSPACE || process.cwd(), file.filename);
      if (!fs.existsSync(absolutePath)) {
         core.warning(`File not found locally: ${absolutePath}`);
         continue;
      }
      const sourceCode = fs.readFileSync(absolutePath, 'utf8');
      const baseName = path.basename(absolutePath, path.extname(absolutePath));

      core.info('Generating tests...');
      const generatedTest = await llm.generateTest(sourceCode, file.filename);
      
      core.info('Running generated tests...');
      const { success, output } = await runGeneratedTest(generatedTest, baseName);

      if (success) {
        commentBody += `✅ Generated edge-case tests passed successfully. No issues found.\n\n`;
      } else {
        core.info('Test failed. Requesting fix...');
        const proposedFix = await llm.proposeFix(sourceCode, output);
        
        commentBody += `❌ Generated edge-case tests caught an issue.\n`;
        commentBody += `<details><summary>Test Failure Output</summary>\n\n\`\`\`text\n${output}\n\`\`\`\n</details>\n\n`;
        commentBody += `#### Proposed Fix\n\`\`\`typescript\n${proposedFix}\n\`\`\`\n\n`;
      }
    }

    core.info('Posting comment to PR...');
    await octokit.rest.issues.createComment({
      owner,
      repo,
      issue_number: prNumber,
      body: commentBody
    });

    core.info('Done!');
  } catch (error: any) {
    core.setFailed(error.message);
  }
}

run();
