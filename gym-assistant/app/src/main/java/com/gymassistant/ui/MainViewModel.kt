package com.gymassistant.ui

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import com.gymassistant.inference.PosePipeline

/** Keeps the loaded model and the rep counts alive when the screen rotates. */
class MainViewModel(application: Application) : AndroidViewModel(application) {
    val pipeline = PosePipeline(application)
    var frontCamera = true
    var voiceEnabled = true

    /** Keeps the poses of the repetition in progress. Used on the pipeline's thread only. */
    val recorder = RepFrameRecorder()

    init {
        // The rep counts start from zero with a new pipeline, so the set does too.
        WorkoutLog.clear(pipeline.exercise)
    }

    override fun onCleared() {
        pipeline.shutdown()
    }
}
