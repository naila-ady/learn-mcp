import { z } from 'zod';

export const getTimeInputSchema = z.object({
  timezone: z.string().optional(),
});

export type GetTimeInput = z.infer<typeof getTimeInputSchema>;

export function getTime(input: GetTimeInput) {
  const timezone = input.timezone || 'UTC';

  try {
    const now = new Date();
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      dateStyle: 'full',
      timeStyle: 'long',
    });

    const formatted = formatter.format(now);

    return {
      content: [
        {
          type: 'text' as const,
          text: `Current time in ${timezone}: ${formatted}`,
        },
      ],
    };
  } catch (error) {
    return {
      content: [
        {
          type: 'text' as const,
          text: `Error: Invalid timezone "${timezone}". Please use IANA timezone format (e.g., "Asia/Karachi", "America/New_York").`,
        },
      ],
      isError: true,
    };
  }
}
