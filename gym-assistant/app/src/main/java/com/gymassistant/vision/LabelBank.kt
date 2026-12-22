package com.gymassistant.vision

import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.exp

/** One thing a picture can be of: an id of the catalogue or the food list. */
class Label(val id: String) {
    /** False for things that are only there so that they are not taken for something else: a wall, a face. */
    val listed: Boolean get() = !id.startsWith("-")
}

/** @param confidence 0..1, all names together make 1 */
data class Match(val label: Label, val confidence: Float)

/**
 * Names pictures. The picture model turns a picture into 768 numbers; every name has 768 weights
 * and a bias, made from its written name by the text half of the same model (tools/lens). The
 * names whose weights fit the picture best are the answer.
 */
class LabelBank(private val labels: List<Label>, private val rows: FloatArray) {
    init {
        require(rows.size == labels.size * (SIZE + 1)) { "${labels.size} names, but ${rows.size} numbers" }
    }

    /**
     * @param embeddings of one or more views of the same thing
     * @param anywhere true to look for things that may be in only one of the views, like the parts
     *   of a meal; false when all views show the same thing
     * @return every name, best first
     */
    fun rank(embeddings: List<FloatArray>, anywhere: Boolean = false): List<Match> {
        val scores = FloatArray(labels.size) { row ->
            val each = embeddings.map { score(row, it) }
            if (anywhere) each.max() else each.average().toFloat()
        }
        val best = scores.max()
        val shares = scores.map { exp((it - best) * SHARPNESS) }
        val sum = shares.sum()
        return labels.indices.map { Match(labels[it], shares[it] / sum) }.sortedByDescending { it.confidence }
    }

    private fun score(row: Int, embedding: FloatArray): Float {
        val start = row * (SIZE + 1)
        var sum = rows[start + SIZE]
        for (i in 0 until SIZE) sum += rows[start + i] * embedding[i]
        return sum
    }

    companion object {
        const val SIZE = 768

        /**
         * Turns differences of score into confidence. Chosen on 394 openly licensed photos of gym
         * equipment, where a confidence of [SURE] or more was right in nine cases out of ten.
         */
        private const val SHARPNESS = 100f
        const val SURE = 0.6f

        fun read(ids: InputStream, numbers: InputStream): LabelBank {
            val labels = ids.bufferedReader().readLines().filter { it.isNotBlank() }
                .map { Label(it.trim()) }
            val bytes = numbers.readBytes()
            val rows = FloatArray(bytes.size / 4)
            ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asFloatBuffer().get(rows)
            return LabelBank(labels, rows)
        }
    }
}
