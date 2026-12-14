package sse.focusflow.app

import android.app.Application
import sse.focusflow.app.focus.FocusEngine
import sse.focusflow.app.auth.AuthManager
import sse.focusflow.app.data.BlockStats
import sse.focusflow.app.ui.TagStore
import sse.focusflow.app.data.Goal
import sse.focusflow.app.shield.ShieldStore

class FocusFlowApp : Application() {
    override fun onCreate() { super.onCreate(); FocusEngine.init(this); ShieldStore.init(this); Goal.init(this); BlockStats.init(this); TagStore.init(this); AuthManager.init(this) }
}
