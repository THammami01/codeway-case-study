import type { SuggestionRequest } from './suggestion-model.ts';

export const request: SuggestionRequest = {
  key: 'btnText',
  type: 'string',
  description: 'Paywall button text',
  defaultValue: 'Try now!',
  countries: ['DE', 'FR'],
};

export const answer = { suggestions: [{ country: 'DE', value: 'Jetzt testen!' }] };

interface SentRequest {
  url: string;
  headers: Headers;
  body: unknown;
}

/** A fetch that never leaves the process, so the real Anthropic SDK runs without a network. */
export function fakeFetch(respond: () => Response) {
  const sent: SentRequest[] = [];
  const fetch = (input: string | URL | Request, init?: RequestInit) => {
    sent.push({
      url: input instanceof Request ? input.url : String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
    });
    return Promise.resolve(respond());
  };
  return { fetch, sent };
}
