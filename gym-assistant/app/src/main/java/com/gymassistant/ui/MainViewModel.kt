package com.gymassistant.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import com.gymassistant.inference.PosePipeline

/** Keeps the loaded model and the rep counts alive when the screen rotates. */
class MainViewModel(application: Application) : AndroidViewModel(application) {
    val pipeline = PosePipeline(application)
    var frontCamera = true
    var voiceEnabled = true

    override fun onCleared() {
        pipeline.shutdown()
    }
}
