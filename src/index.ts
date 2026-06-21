import * as fs from 'fs';
import * as path from 'path';
import { GeminiLLMService } from './llm';
import { runGeneratedTest } from './runner';

async function main() {
  const targetFileArg = process.argv[2];
  if (!targetFileArg) {
    console.error("Usage: npx ts-node src/index.ts <path-to-file>");
    process.exit(1);
  }

  const absolutePath = path.resolve(targetFileArg);
  if (!fs.existsSync(absolutePath)) {
    console.error(`File not found: ${absolutePath}`);
    process.exit(1);
  }

  const sourceCode = fs.readFileSync(absolutePath, 'utf8');
  const baseName = path.basename(absolutePath, path.extname(absolutePath));

  const llm = new GeminiLLMService();

  console.log(`\n--- Autonomous PR Reviewer ---`);
  console.log(`Target: ${targetFileArg}\n`);

  // Step 1: Generate Test
  const generatedTest = await llm.generateTest(sourceCode, targetFileArg);
  console.log(`✅ [Step 1] AI generated test suite.`);

  // Step 2: Run Test
  const { success, output } = await runGeneratedTest(generatedTest, baseName);
  
  console.log(`\n--- JEST RAW OUTPUT ---`);
  console.log(output);
  console.log(`-----------------------\n`);

  if (success) {
    console.log(`\n✅ [Step 2] Tests passed successfully! No changes needed.`);
  } else {
    console.log(`\n❌ [Step 2] AI-generated test caught an edge-case failure.`);
    console.log(`\n--- Test Error Output Snippet ---`);
    const failIndex = output.indexOf('FAIL');
    const snippetEnd = Math.min(failIndex + 1000, output.length);
    console.log(output.substring(failIndex, snippetEnd) + '...');
    
    // Step 3: Propose Fix
    console.log(`\n[Step 3] Asking AI to propose a fix based on the failure...`);
    const proposedFix = await llm.proposeFix(sourceCode, output);
    
    console.log(`\n💡 [AI Fix Proposal]`);
    console.log(`=============================`);
    console.log(proposedFix.trim());
    console.log(`=============================`);
    console.log(`\nAction required: Review and apply the fix to ${targetFileArg}.`);
  }
}

main().catch(err => {
  console.error("An error occurred:", err);
  process.exit(1);
});
