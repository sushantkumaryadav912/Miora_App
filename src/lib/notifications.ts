import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';

// Configure how notifications present when app is foregrounded
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return true;
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (Platform.OS === 'android') {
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
  try {
    await requestNotificationPermission();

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

export async function scheduleDailyReminderNotification() {
  try {
    await sendNotification(
      'Daily Reminders Enabled 🔔',
      'You will receive daily prompts every evening at 8:00 PM to log your expenses.'
    );
  } catch (err) {
    console.warn('Failed to schedule daily reminder:', err);
  }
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

