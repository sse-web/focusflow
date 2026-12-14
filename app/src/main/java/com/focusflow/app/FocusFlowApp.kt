package com.focusflow.app

import android.app.Application
import com.focusflow.app.focus.FocusEngine

class FocusFlowApp : Application() {
    override fun onCreate() { super.onCreate(); FocusEngine.init(this) }
}
