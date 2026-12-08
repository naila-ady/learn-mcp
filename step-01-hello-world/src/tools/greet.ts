import { z } from 'zod';

export const greetInputSchema = z.object({
  name: z.string().min(1, 'Name is required'),
});

export type GreetInput = z.infer<typeof greetInputSchema>;

export function greet(input: GreetInput) {
  return {
    content: [
      {
        type: 'text' as const,
        text: `Hello, ${input.name}! Welcome to your first MCP server.`,
      },
    ],
  };
}
