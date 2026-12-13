import type {
  InteractiveButtonOption,
  InteractiveListSection,
} from '../../../messaging/domain/interfaces';
import type { BotHandoffStatus, BotState } from '../enums';
import type { BotSessionContext } from './bot-session-context.interface';

export type BotReplyAction =
  | {
      kind: 'text';
      body: string;
    }
  | {
      kind: 'buttons';
      body: string;
      footer?: string;
      buttons: readonly InteractiveButtonOption[];
    }
  | {
      kind: 'list';
      body: string;
      buttonText: string;
      footer?: string;
      sections: readonly InteractiveListSection[];
    };

export interface BotTransitionResult {
  nextState: BotState;
  handoffStatus: BotHandoffStatus;
  context: BotSessionContext;
  replies: BotReplyAction[];
}
