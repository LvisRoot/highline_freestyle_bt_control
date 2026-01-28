package com.highline.media

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import androidx.media.session.MediaButtonReceiver
import android.support.v4.media.session.MediaSessionCompat
import android.view.KeyEvent

// Minimal foreground service that holds a MediaSession and emits media button presses
class MediaButtonService : Service() {
    companion object {
        const val CHANNEL_ID = "media_button_channel"
        var eventCount: Int = 0
    }

    private lateinit var mediaSession: MediaSessionCompat

    override fun onCreate() {
        super.onCreate()
        createNotificationChannel()
        mediaSession = MediaSessionCompat(this, "MediaButtonService")
        mediaSession.setCallback(object : MediaSessionCompat.Callback() {
            override fun onMediaButtonEvent(mediaButtonIntent: Intent?): Boolean {
                val keyEvent = mediaButtonIntent?.getParcelableExtra<KeyEvent>(Intent.EXTRA_KEY_EVENT)
                if (keyEvent != null && keyEvent.action == KeyEvent.ACTION_DOWN) {
                    // increment and notify listeners via a broadcast; the plugin will bridge to JS
                    eventCount += 1
                    val b = Intent("com.highline.media.MEDIA_BUTTON_EVENT")
                    b.putExtra("count", eventCount)
                    b.putExtra("keycode", keyEvent.keyCode)
                    sendBroadcast(b)
                }
                return true
            }
        })

        val pendingIntent: PendingIntent = MediaButtonReceiver.buildMediaButtonPendingIntent(this, KeyEvent.KEYCODE_MEDIA_PLAY)
        mediaSession.setMediaButtonReceiver(pendingIntent)

        val notification: Notification = NotificationCompat.Builder(this, CHANNEL_ID)
            .setContentTitle("Highline Controls")
            .setContentText("Listening for media buttons")
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentIntent(pendingIntent)
            .build()

        startForeground(1, notification)
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // keep running
        return START_STICKY
    }

    override fun onDestroy() {
        mediaSession.release()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
            val channel = NotificationChannel(CHANNEL_ID, "Media Buttons", NotificationManager.IMPORTANCE_LOW)
            nm.createNotificationChannel(channel)
        }
    }
}
