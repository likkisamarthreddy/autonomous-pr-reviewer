import * as fs from 'fs';
import * as path from 'path';
import execa from 'execa';

export async function runGeneratedTest(testCode: string, targetFileBaseName: string): Promise<{ success: boolean; output: string }> {
  const tempDir = path.join(__dirname, '..', 'ai_temp');
  
  // Ensure temp dir exists
  if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir);
  }

  const testFilePath = path.join(tempDir, `${targetFileBaseName}.spec.ts`);
  
  // Write the test code to the temporary file
  fs.writeFileSync(testFilePath, testCode);
  console.log(`[Runner] Generated test saved to ${testFilePath}`);

  try {
    console.log(`[Runner] Executing Jest...`);
    const relativeTestPath = path.relative(process.cwd(), testFilePath).replace(/\\\\/g, '/');
    // Run jest. We use the --passWithNoTests flag to be safe, but it should find our test.
    const { stdout, stderr } = await execa('npx', ['jest', relativeTestPath], {
      reject: false // Don't throw an exception if the test fails, we want to capture the output
    });

    const output = `${stdout}\n${stderr}`;
    
    // Jest exits with code 1 if tests fail
    if (output.includes('failed') || output.includes('FAIL')) {
      return { success: false, output };
    }
    
    return { success: true, output };
  } finally {
    // Clean up
    if (fs.existsSync(testFilePath)) {
      fs.unlinkSync(testFilePath);
    }
  }
}
