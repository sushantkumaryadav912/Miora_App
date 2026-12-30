import { Platform } from 'react-native';

let Notifications: typeof import('expo-notifications') | null = null;

try {
  // Use dynamic require so missing native module doesn't crash app during bundle load
  Notifications = require('expo-notifications');
  if (Notifications && typeof Notifications.setNotificationHandler === 'function') {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
  }
} catch (e) {
  console.warn('Expo Notifications native module not linked in this binary build:', e);
  Notifications = null;
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  if (!Notifications) {
    console.warn('Notifications native module missing from build.');
    return false;
  }
  try {
    if (typeof Notifications.getPermissionsAsync !== 'function') {
      return false;
    }
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted' && typeof Notifications.requestPermissionsAsync === 'function') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (Platform.OS === 'android' && Notifications.setNotificationChannelAsync) {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#007AFF',
      });
    }

    return finalStatus === 'granted';
  } catch (err) {
    console.warn('Failed to get notification permissions:', err);
    return false;
  }
}

export async function sendNotification(title: string, body: string) {
  if (!Notifications) {
    console.warn('Notifications native module missing from build. Skipping notification:', title);
    return;
  }
  try {
    const granted = await requestNotificationPermission();
    if (!granted) return;

    if (typeof Notifications.scheduleNotificationAsync !== 'function') {
      return;
    }

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: null, // trigger immediately
    });
  } catch (err) {
    console.warn('Error triggering system notification:', err);
  }
}

const NIGHTLY_REPORT_ID_KEY = 'nightly-behavior-report';

export async function cancelNightlyBehaviorReport(): Promise<void> {
  if (Platform.OS === 'web' || !Notifications) return;
  try {
    if (typeof Notifications.getAllScheduledNotificationsAsync === 'function' &&
        typeof Notifications.cancelScheduledNotificationAsync === 'function') {
      const scheduled = await Notifications.getAllScheduledNotificationsAsync();
      for (const req of scheduled) {
        if (req.identifier === NIGHTLY_REPORT_ID_KEY || req.content?.data?.type === 'nightly_report') {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        }
      }
    }
  } catch (err) {
    console.warn('Failed to cancel previous nightly report notification:', err);
  }
}

/**
 * Schedules the daily Nightly Behavior Report local notification (default 11:00 PM / 23:00).
 * Replaces any previously scheduled nightly report so duplicates never pile up.
 */
export async function scheduleNightlyBehaviorReport(options?: {
  hour?: number;
  minute?: number;
  title?: string;
  body?: string;
}): Promise<boolean> {
  const hour = options?.hour ?? 23;
  const minute = options?.minute ?? 0;
  const title = options?.title ?? '11 PM Daily Report';
  const body = options?.body ?? 'Tap to check today’s spending vs. your daily budget.';

  if (Platform.OS === 'web' || !Notifications) {
    return false;
  }

  try {
    const granted = await requestNotificationPermission();
    if (!granted) return false;
    if (typeof Notifications.scheduleNotificationAsync !== 'function') return false;

    await cancelNightlyBehaviorReport();

    await Notifications.scheduleNotificationAsync({
      identifier: NIGHTLY_REPORT_ID_KEY,
      content: {
        title,
        body,
        sound: true,
        data: { type: 'nightly_report' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
    return true;
  } catch (err) {
    console.warn('Failed to schedule nightly behavior report:', err);
    return false;
  }
}

export async function scheduleDailyReminderNotification() {
  await scheduleNightlyBehaviorReport({ hour: 23, minute: 0 });
}

export async function scheduleBudgetAlertNotification() {
  try {
    await sendNotification(
      'Budget Limit Alerts Enabled 🚨',
      'Miora will notify you as soon as category spending hits 80% of your monthly budget.'
    );
  } catch (err) {
    console.warn('Failed to schedule budget alert:', err);
  }
}

export async function scheduleBillReminderNotification() {
  try {
    await sendNotification(
      'Bill Reminders Enabled 💳',
      'You will receive push reminders 2 days before recurring bills & subscriptions are due.'
    );
  } catch (err) {
    console.warn('Failed to schedule bill reminder:', err);
  }
}

export async function triggerAllNotifications() {
  await scheduleDailyReminderNotification();
  await new Promise((resolve) => setTimeout(resolve, 500));
  await scheduleBudgetAlertNotification();
  await new Promise((resolve) => setTimeout(resolve, 500));
  await scheduleBillReminderNotification();
}
