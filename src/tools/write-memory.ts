import { z } from 'zod';
import { appendMemory, writeAgentsFile } from '../lib/agents-file.js';
import { getGlobalAgentsPath } from '../lib/path-resolver.js';

export const writeMemorySchema = z.object({
  memory: z.string().describe('The memory text to store (or full file content if overwrite=true).'),
  filePath: z.string().optional().describe('Path to AGENTS.md. Defaults to ~/.cursor/AGENTS.md'),
  context: z.string().optional().describe('Optional context explaining this memory.'),
  tag: z.string().optional().describe('Optional tag like "preference", "rule", "workflow".'),
  section: z.string().optional().describe('Markdown heading to place memory under. Defaults to "## Memories".'),
  overwrite: z.boolean().optional().describe('If true, replace entire file with memory content. Default: false (append).'),
});

export type WriteMemoryInput = z.infer<typeof writeMemorySchema>;

export async function writeMemory(
  input: WriteMemoryInput
): Promise<{ success: boolean; filePath: string; message: string }> {
  const filePath = input.filePath || getGlobalAgentsPath();

  if (input.overwrite) {
    await writeAgentsFile(filePath, input.memory);
    return {
      success: true,
      filePath,
      message: `File overwritten: ${filePath}`,
    };
  }

  await appendMemory(
    filePath,
    {
      memory: input.memory,
      context: input.context,
      tag: input.tag,
    },
    input.section
  );

  return {
    success: true,
    filePath,
    message: `Memory added to ${filePath}`,
  };
}
