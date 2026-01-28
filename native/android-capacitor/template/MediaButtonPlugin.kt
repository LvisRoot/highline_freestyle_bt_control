package com.highline.media

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.JSObject
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.PluginMethod

@CapacitorPlugin(name = "MediaButtonPlugin")
class MediaButtonPlugin : Plugin() {
    private val receiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            if (intent?.action == "com.highline.media.MEDIA_BUTTON_EVENT") {
                val count = intent.getIntExtra("count", 0)
                val keycode = intent.getIntExtra("keycode", -1)
                val data = JSObject()
                data.put("count", count)
                data.put("keycode", keycode)
                notifyListeners("mediaButton", data)
            }
        }
    }

    override fun load() {
        val filter = IntentFilter("com.highline.media.MEDIA_BUTTON_EVENT")
        context?.registerReceiver(receiver, filter)
    }

    @PluginMethod
    fun start(call: PluginCall) {
        val intent = Intent(context, MediaButtonService::class.java)
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            context?.startForegroundService(intent)
        } else {
            context?.startService(intent)
        }
        call.resolve()
    }

    @PluginMethod
    fun stop(call: PluginCall) {
        val intent = Intent(context, MediaButtonService::class.java)
        context?.stopService(intent)
        call.resolve()
    }

    @PluginMethod
    fun getCount(call: PluginCall) {
        val r = JSObject()
        r.put("count", MediaButtonService.eventCount)
        call.resolve(r)
    }

    override fun handleOnDestroy() {
        try { context?.unregisterReceiver(receiver) } catch (e: Exception) {}
        super.handleOnDestroy()
    }
}
