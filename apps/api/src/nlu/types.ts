import type { Modifiers, ParsedIntent } from '@marshrut/shared';

export interface IntentInput {
  themeId?: string;
  query?: string;
  modifiers?: Modifiers;
}

/**
 * Архитектурный контракт разбора намерения пользователя.
 * Вся бизнес-логика зависит только от ParsedIntent, что позволяет
 * подключить любую LLM-реализацию заменой одного провайдера.
 */
export interface IIntentParser {
  parse(input: IntentInput): Promise<ParsedIntent>;
}
