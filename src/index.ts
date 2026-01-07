#!/usr/bin/env node

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListPromptsRequestSchema,
  GetPromptRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import { writeMemory, writeMemorySchema } from './tools/write-memory.js';
import { readMemory, readMemorySchema } from './tools/read-memory.js';
import { findNearestAgentsFile, getProjectAgentsPath } from './lib/path-resolver.js';

const server = new Server(
  {
    name: 'remember-mcp',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
      prompts: {},
    },
  }
);

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'write-memory',
        description: 'Write to AGENTS.md - append a memory entry or overwrite entire file',
        inputSchema: {
          type: 'object',
          properties: {
            memory: {
              type: 'string',
              description: 'The memory text to store (or full file content if overwrite=true).',
            },
            filePath: {
              type: 'string',
              description: 'Path to AGENTS.md. Defaults to ~/.cursor/AGENTS.md',
            },
            context: {
              type: 'string',
              description: 'Optional context explaining this memory (ignored if overwrite=true).',
            },
            tag: {
              type: 'string',
              description: 'Optional tag like "preference", "rule", "workflow" (ignored if overwrite=true).',
            },
            section: {
              type: 'string',
              description: 'Markdown heading to place memory under (ignored if overwrite=true).',
            },
            overwrite: {
              type: 'boolean',
              description: 'If true, replace entire file. Default: false (append).',
            },
          },
          required: ['memory'],
        },
      },
      {
        name: 'read-memory',
        description: 'Read contents of AGENTS.md (defaults to ~/.cursor/AGENTS.md)',
        inputSchema: {
          type: 'object',
          properties: {
            filePath: {
              type: 'string',
              description: 'Path to AGENTS.md. Defaults to ~/.cursor/AGENTS.md',
            },
            section: {
              type: 'string',
              description: 'Optional section to read. If omitted, returns entire file.',
            },
          },
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    if (name === 'write-memory') {
      const parsed = writeMemorySchema.parse(args);
      const result = await writeMemory(parsed);
      return {
        content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
      };
    }

    if (name === 'read-memory') {
      const parsed = readMemorySchema.parse(args || {});
      const result = await readMemory(parsed);
      return {
        content: [{ type: 'text', text: result.content || '(empty)' }],
      };
    }

    return {
      content: [{ type: 'text', text: `Unknown tool: ${name}` }],
      isError: true,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      content: [{ type: 'text', text: `Error: ${message}` }],
      isError: true,
    };
  }
});

server.setRequestHandler(ListPromptsRequestSchema, async () => {
  return {
    prompts: [
      {
        name: 'remember',
        description: 'Save a memory to ~/.cursor/AGENTS.md using conversation context.',
      },
      {
        name: 'remember-project',
        description: 'Save a project-specific memory to AGENTS.md in the current workspace. Path is auto-detected from client roots.',
      },
      {
        name: 'organize',
        description: 'Reorganize and clean up ~/.cursor/AGENTS.md - dedupe, group, remove outdated.',
      },
    ],
  };
});

server.setRequestHandler(GetPromptRequestSchema, async (request) => {
  const { name } = request.params;

  if (name === 'remember') {
    return {
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Save a memory to the global AGENTS.md file (~/.cursor/AGENTS.md).

Based on our conversation, determine what should be remembered. Then call the write-memory tool with:
- memory: A clear, actionable statement
- tag: Appropriate category (preference, rule, workflow, context)
- context: Relevant background from our conversation (if helpful)

Do not include filePath - it defaults to ~/.cursor/AGENTS.md`,
          },
        },
      ],
    };
  }

  if (name === 'remember-project') {
    let projectPath: string | undefined;

    // Get workspace root from client roots capability
    try {
      const rootsResult = await server.listRoots();
      if (rootsResult.roots.length > 0) {
        const rootUri = rootsResult.roots[0].uri;
        // Convert file:// URI to path
        projectPath = rootUri.startsWith('file://')
          ? rootUri.slice(7)
          : rootUri;
      }
    } catch {
      // Client may not support roots capability
    }

    if (!projectPath) {
      throw new Error('Could not determine project path. Ensure your client (Cursor/VS Code) supports the MCP roots capability.');
    }

    let filePath = await findNearestAgentsFile(projectPath, projectPath);
    if (!filePath) {
      filePath = getProjectAgentsPath(projectPath);
    }

    return {
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Save a project-specific memory to the project's AGENTS.md file.

IMPORTANT: The filePath has been pre-resolved. Do NOT modify or guess the path.

Call the write-memory tool with these exact parameters:
- filePath: "${filePath}" (use exactly as provided, do not change)
- memory: A clear, actionable statement relevant to this project
- tag: Appropriate category (feature, api, pattern, convention)
- context: Brief background from our conversation (if helpful)`,
          },
        },
      ],
    };
  }

  if (name === 'organize') {
    return {
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text: `Reorganize and clean up the global AGENTS.md file.

Steps:
1. Call read-memory to get current content
2. Analyze the content and:
   - Remove duplicate or very similar entries
   - Group related memories under appropriate sections
   - Remove outdated or contradictory entries
   - Improve clarity of existing entries
3. Call write-memory with overwrite=true and the reorganized content

Preserve the markdown structure with # AGENTS.md header and ## sections.`,
          },
        },
      ],
    };
  }

  throw new Error(`Unknown prompt: ${name}`);
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((error) => {
  console.error('Server error:', error);
  process.exit(1);
});
