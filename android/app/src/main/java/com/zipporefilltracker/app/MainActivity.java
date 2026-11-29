package com.zipporefilltracker.app;

import android.content.Intent;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppSettingsPlugin.class);
        registerPlugin(ZippoRemindersPlugin.class);
        Intent launchIntent = getIntent();
        if (launchIntent != null) {
            String openView = launchIntent.getStringExtra("zippoOpenView");
            if (openView != null && !openView.isEmpty()) {
                ReminderStore.setPendingOpenView(this, openView);
            }
        }
        super.onCreate(savedInstanceState);
    }
}
