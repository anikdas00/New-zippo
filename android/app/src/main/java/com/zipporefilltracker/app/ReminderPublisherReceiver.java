package com.zipporefilltracker.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONException;
import org.json.JSONObject;

public class ReminderPublisherReceiver extends BroadcastReceiver {
    public static final String EXTRA_REMINDER_JSON = "reminder_json";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        String rawJson = intent.getStringExtra(EXTRA_REMINDER_JSON);
        if (rawJson == null || rawJson.isEmpty()) return;

        try {
            JSONObject item = new JSONObject(rawJson);
            int id = item.optInt("id", -1);
            String weekKey = item.optString("weekKey", "");
            boolean isTest = item.optBoolean("isTest", false);

            if (!isTest && ReminderStore.isWeekDone(context, weekKey)) {
                return;
            }

            if (id > 0 && !isTest) {
                ReminderScheduler.markDelivered(context, id);
            }

            ReminderScheduler.postNotificationFromJson(context, item);
        } catch (JSONException ignored) {}
    }
}
