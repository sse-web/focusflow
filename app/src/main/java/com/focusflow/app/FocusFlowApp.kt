package com.focusflow.app

import android.app.Application
import com.focusflow.app.focus.FocusEngine
import com.focusflow.app.shield.ShieldStore

class FocusFlowApp : Application() {
    override fun onCreate() { super.onCreate(); FocusEngine.init(this); ShieldStore.init(this) }
}
