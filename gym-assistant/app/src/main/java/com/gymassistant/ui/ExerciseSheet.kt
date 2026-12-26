package com.gymassistant.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.widget.GridLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.gymassistant.R
import com.gymassistant.exercise.CoachWords
import com.gymassistant.exercise.ExerciseType
import java.io.IOException

/** The pictures of the exercises: the figure of the web interface, from its bundled files. */
object ExerciseFigures {
    private fun file(type: ExerciseType) = when (type) {
        ExerciseType.SQUAT -> "moves/squat"
        ExerciseType.PUSH_UP -> "moves/push_up"
        ExerciseType.BICEP_CURL -> "lifts/dumbbell_curl"
        ExerciseType.SHOULDER_PRESS -> "moves/dumbbell_overhead_press"
        ExerciseType.BOXING -> "moves/shadow_boxing"
        ExerciseType.PLANK -> "moves/plank"
        ExerciseType.LUNGE -> "moves/split_squat"
        ExerciseType.DEADLIFT -> "moves/dumbbell_deadlift"
        ExerciseType.LATERAL_RAISE -> "moves/dumbbell_lateral_raise"
        ExerciseType.BENT_OVER_ROW -> "lifts/barbell_row"
        ExerciseType.GLUTE_BRIDGE -> "moves/glute_bridge"
        ExerciseType.SIT_UP -> "machines/ab_mat"
        ExerciseType.JUMPING_JACK -> "moves/jumping_jack"
    }

    /** Null in a build without the web interface. */
    fun of(context: Context, type: ExerciseType): Bitmap? = try {
        context.assets.open("web/${file(type)}.webp").use(BitmapFactory::decodeStream)
    } catch (e: IOException) {
        null
    }
}

/** Opens the sheet to choose an exercise from; [onChosen] is called with the one that was tapped. */
fun showExerciseSheet(context: Context, current: ExerciseType, onChosen: (ExerciseType) -> Unit): BottomSheetDialog {
    val dialog = BottomSheetDialog(context)
    val view = LayoutInflater.from(context).inflate(R.layout.sheet_exercises, null)
    val language = CoachLanguage.of(context)
    val grid = view.findViewById<GridLayout>(R.id.exerciseGrid)
    val density = context.resources.displayMetrics.density
    grid.columnCount = if (context.resources.configuration.screenWidthDp > 600) 5 else 3
    for (type in ExerciseType.entries) {
        val tile = LinearLayout(context).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setBackgroundResource(R.drawable.tile)
            isSelected = type == current
            isClickable = true
            isFocusable = true
            val pad = (8 * density).toInt()
            setPadding(pad, pad, pad, pad)
            setOnClickListener {
                dialog.dismiss()
                onChosen(type)
            }
        }
        tile.addView(
            ImageView(context).apply {
                setImageBitmap(ExerciseFigures.of(context, type))
                scaleType = ImageView.ScaleType.FIT_CENTER
                importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            },
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (92 * density).toInt()),
        )
        tile.addView(
            TextView(context).apply {
                text = CoachWords.say(type.title, language)
                gravity = Gravity.CENTER
                textSize = 14f
                maxLines = 2
                setTextColor(CoachStyle.color(context, R.color.text_primary))
            },
            LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, (40 * density).toInt()),
        )
        grid.addView(
            tile,
            GridLayout.LayoutParams(GridLayout.spec(GridLayout.UNDEFINED), GridLayout.spec(GridLayout.UNDEFINED, 1f)).apply {
                width = 0
                val gap = (4 * density).toInt()
                setMargins(gap, gap, gap, gap)
            },
        )
    }
    dialog.setContentView(view)
    dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
    dialog.behavior.skipCollapsed = true
    dialog.show()
    return dialog
}
