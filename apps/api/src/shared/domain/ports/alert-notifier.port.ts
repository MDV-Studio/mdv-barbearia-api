import type { AlertEvent } from '../interfaces';

export const ALERT_NOTIFIER = Symbol('ALERT_NOTIFIER');

export interface AlertNotifier {
  notify(event: AlertEvent): Promise<void>;
}
