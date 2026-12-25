# How well do pictures show a change of weight?

The page "Your body" says how much slimmer somebody has become from pictures. Before building it,
this was measured, because a wrong number about somebody's body is worse than none.

**Method.** Virtual adults of known weight and waist (the Anny body model, Apache 2.0, with MakeHuman's
CC0 shapes), each at two weights, drawn as a phone would see them: other clothes, other places of the
phone, slight tilt, picture noise, plain and cluttered backgrounds. The app's own outline model
(`pose_outline_full.tflite`) looked at the pictures. The person's height gives the scale; widths are
read at 100 heights.

**One slow turn.** The mean width over all directions times π is what a tape measure would show
(Cauchy). The widths are fitted with waves that repeat every half turn; the constant is the mean, and
what is left over ("restless") says how far the frames can be trusted.

| | weight change off by | waist change off by |
|---|---|---|
| turn, plain wall, same place | typically 0.5 to 1.1 kg, none of 17 above 3 kg | about 0.6 to 1 cm |
| front and side photo, plain wall, same place | typically about 1 kg, 9 of 10 below 2 to 4.7 kg | |
| the same, phone elsewhere | typically about 1 to 1.2 kg, 9 of 10 below 3.5 kg | |
| cluttered background | up to 18 kg | |

Weight follows the size of the trunk (sum of squared widths, 53 to 68 % of the height) to the power
0.75 after a turn, 0.55 between photo pairs.

**What the app does with it** (`web/src/body/scan.ts`)

- After a turn the range is ±3 kg and ±3 cm, between photo pairs ±5 kg and ±4.5 cm.
- As long as the range includes "no change", it says that there is no clear change yet.
- Turns with a restlessness of 1.3 cm or more are refused; that caught the cluttered backgrounds
  except for one that was 4 kg off.
- When there are weighings near both days, the scales are the headline and the pictures come second.

**Limits.** Nobody real was measured. Real people breathe, wear cloth that folds, and stand
differently each time, so expect worse than this table. It is not a medical measurement.

`lib.py` draws the people, `ev.py` measures them, `fit.py` compares, `seq.py` writes the recordings
that `BodyTurnTest` plays back. They need the Anny package and OpenCV.
