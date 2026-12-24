package com.appiris

import android.os.Build
import android.os.Bundle
import android.view.Display
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.fabricEnabled
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  /**
   * Returns the name of the main component registered from JavaScript. This is used to schedule
   * rendering of the component.
   */
  override fun getMainComponentName(): String = "AppIris"

  /**
   * Returns the instance of the [ReactActivityDelegate]. We use [DefaultReactActivityDelegate]
   * which allows you to enable New Architecture with a single boolean flags [fabricEnabled]
   */
  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName, fabricEnabled)

  override fun onCreate(savedInstanceState: Bundle?) {
    // null: react-native-screens can't restore its fragments after the process is
    // killed, so start fresh rather than crash (per the library's setup guide).
    super.onCreate(null)
    preferHighestRefreshRate()
  }

  /**
   * Ask for the panel's fastest mode (e.g. 120 Hz). Many Android skins — Xiaomi
   * HyperOS among them — keep apps at 60 Hz unless the window requests more,
   * which makes scrolling and screen transitions look laggy next to system apps.
   */
  private fun preferHighestRefreshRate() {
    val display: Display =
        (if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) display
        else @Suppress("DEPRECATION") windowManager.defaultDisplay) ?: return
    val current = display.mode
    val fastest =
        display.supportedModes
            .filter {
              it.physicalWidth == current.physicalWidth &&
                  it.physicalHeight == current.physicalHeight
            }
            .maxByOrNull { it.refreshRate } ?: return
    if (window.attributes.preferredDisplayModeId != fastest.modeId) {
      window.attributes = window.attributes.also { it.preferredDisplayModeId = fastest.modeId }
    }
  }
}
