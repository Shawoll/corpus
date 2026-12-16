# Exercises: review checklist for a physiotherapist

Corpus has 32 gentle exercises (`data/exercises.json`, Slovak in `locales/sk/data/exercises.json`). Claude drafted them; they have **not yet been reviewed by a physiotherapist**. This page lists what to check. Each exercise is also a plain page (`en/exercise/<id>.html`) and plays on the 3D skeleton in the app (`#/x/<id>`).

## What to check for every exercise

- [ ] The steps are safe, complete and in the right order for a general adult reader with no supervision.
- [ ] The dose (sets, repetitions, hold) is a sensible starting point, not a target.
- [ ] “When to skip it” names the real contraindications for a general audience, without diagnosing.
- [ ] “Muscles it works” and “Joints it moves” are right (they also put the exercise on those structures’ pages).
- [ ] The animation shows the movement faithfully enough not to mislead: direction, range, starting position. It is a rough skeleton, not a demonstration video, and its ranges stay modest on purpose.
- [ ] Where it is offered under “Where does it hurt?”, it suits that cause. Only causes marked *self-care* may offer exercises (the data check enforces this).
- [ ] A cause marked “(once it settles)” is a fresh injury: its exercises are offered only once the pain starts to ease. Check that the right causes carry it, and that none needs a longer wait or no exercise at all.

## Shared text

- **Disclaimer** (on every exercise page): These are general, gentle exercises, not a treatment plan. They are not a substitute for advice from a doctor or physiotherapist, who can tell you what suits you. Start slowly, within what is comfortable, and add repetitions gradually over the days and weeks.
- **Stop and get advice if you feel**: Sharp pain, or pain that keeps getting worse; Numbness, tingling or weakness in an arm or leg; Dizziness, feeling faint or short of breath; Chest pain or a racing heart.

- [ ] The disclaimer and the stop signs are adequate.

## The exercises

### Neck

#### Chin tuck (`chin-tuck`)

- Position: standing · level: easy · dose: 2 × 10, hold 3 s
- Works: Splenius, Trapezius · moves: Atlanto-occipital joint, Intervertebral joints
- Offered for: Head: Tension-type headache; Neck: Neck strain; Neck: Wear in the neck; Upper back: Postural strain
- Skip it if: It brings on pain, pins and needles or dizziness.
- [ ] Reviewed

#### Neck side stretch (`neck-side-bend`)

- Position: standing · level: easy · dose: 3 reps, hold 5 s, each side
- Works: Trapezius, Scalene muscles, Levator scapulae, Sternocleidomastoid · moves: Intervertebral joints, Atlanto-occipital joint
- Offered for: Head: Tension-type headache; Neck: Neck strain; Neck: Wry neck
- Skip it if: It brings on pain or tingling down an arm.
- [ ] Reviewed

#### Neck turns (`neck-rotation`)

- Position: standing · level: easy · dose: 3 reps, hold 5 s, each side
- Works: Sternocleidomastoid, Splenius, Levator scapulae · moves: Atlanto-axial joint, Intervertebral joints
- Offered for: Neck: Neck strain; Neck: Wry neck; Neck: Wear in the neck
- Skip it if: It makes you dizzy, or brings on pain or tingling in an arm.
- [ ] Reviewed

### Shoulders

#### Shoulder rolls (`shoulder-rolls`)

- Position: standing · level: easy · dose: 1 × 10
- Works: Trapezius, Levator scapulae, Rhomboids · moves: Sternoclavicular joint, Acromioclavicular joint
- Offered for: Head: Tension-type headache
- Skip it if: You have a painful or recently injured shoulder.
- [ ] Reviewed

#### Shoulder blade squeeze (`scapular-squeeze`)

- Position: standing · level: easy · dose: 2 × 10, hold 5 s
- Works: Rhomboids, Trapezius · moves: Acromioclavicular joint, Sternoclavicular joint
- Offered for: Upper back: Postural strain
- Skip it if: It causes pain in the shoulder or neck.
- [ ] Reviewed

#### Doorway chest stretch (`doorway-chest-stretch`)

- Position: standing · level: easy · dose: 3 reps, hold 20 s
- Works: Pectoralis major, Pectoralis minor, Deltoid · moves: Shoulder joint
- Offered for: Upper back: Postural strain
- Skip it if: Your shoulder has ever dislocated, or the stretch causes pain or tingling in your arms.
- [ ] Reviewed

#### Wall angels (`wall-angels`)

- Position: standing · level: moderate · dose: 2 × 8
- Works: Trapezius, Serratus anterior, Rotator cuff, Deltoid · moves: Shoulder joint, Acromioclavicular joint
- Offered for: —
- Skip it if: Raising your arms is painful, or you have a recent shoulder injury.
- [ ] Reviewed

#### Cross-body shoulder stretch (`cross-body-stretch`)

- Position: standing · level: easy · dose: 2 reps, hold 20 s, each side
- Works: Deltoid, Rotator cuff, Rhomboids · moves: Shoulder joint
- Offered for: —
- Skip it if: It pinches at the front of the shoulder.
- [ ] Reviewed

### Back

#### Open book (`open-book`)

- Position: side-lying · level: easy · dose: 8 reps, hold 3 s, each side
- Works: External oblique, Pectoralis major · moves: Intervertebral joints, Costovertebral joints
- Offered for: Upper back: Postural strain; Mid back: Muscle strain
- Skip it if: You have shoulder pain lying on your side, or the twist causes back pain.
- [ ] Reviewed

#### Cat–cow (`cat-cow`)

- Position: all-fours · level: easy · dose: 10 reps
- Works: Erector spinae, Rectus abdominis · moves: Intervertebral joints
- Offered for: Mid back: Muscle strain; Lower back: Lower back pain; Tailbone: Pain from the lower back
- Skip it if: Kneeling hurts your knees or wrists (try it seated instead).
- [ ] Reviewed

#### Child’s pose (`childs-pose`)

- Position: all-fours · level: easy · dose: 3 reps, hold 30 s
- Works: Erector spinae, Latissimus dorsi, Gluteus maximus · moves: Intervertebral joints, Hip joint, Shoulder joint
- Offered for: —
- Skip it if: You have knee pain when kneeling or bending the knees fully.
- [ ] Reviewed

#### Pelvic tilt (`pelvic-tilt`)

- Position: supine-knees-bent · level: easy · dose: 2 × 10, hold 3 s
- Works: Rectus abdominis, External oblique, Internal oblique & transversus abdominis · moves: Intervertebral joints, Hip joint
- Offered for: Lower back: Lower back pain; Tailbone: Pain from the lower back
- Skip it if: It causes pain in your back or down a leg.
- [ ] Reviewed

#### Knee to chest (`knee-to-chest`)

- Position: supine · level: easy · dose: 3 reps, hold 20 s, each side
- Works: Gluteus maximus, Erector spinae, Hamstrings · moves: Hip joint, Intervertebral joints
- Offered for: Lower back: Lower back pain; Lower back: Sacroiliac joint pain; Tailbone: Pain from the lower back; Buttock: Sacroiliac joint pain
- Skip it if: You have had a hip replacement (ask how far you may bend), or it causes pain down the leg.
- [ ] Reviewed

#### Knee rolls (`lower-trunk-rotation`)

- Position: supine-knees-bent · level: easy · dose: 10 reps
- Works: External oblique, Erector spinae, Quadratus lumborum · moves: Intervertebral joints
- Offered for: Lower back: Lower back pain
- Skip it if: It causes pain in your back or down a leg.
- [ ] Reviewed

### Core

#### Bird dog (`bird-dog`)

- Position: all-fours · level: moderate · dose: 2 × 8, hold 3 s, each side
- Works: Erector spinae, Gluteus maximus, Deltoid · moves: Hip joint, Shoulder joint, Intervertebral joints
- Offered for: —
- Skip it if: Kneeling hurts your knees or wrists, or it causes back pain.
- [ ] Reviewed

#### Dead bug (`dead-bug`)

- Position: supine · level: moderate · dose: 2 × 8, each side
- Works: Rectus abdominis, External oblique, Iliopsoas · moves: Hip joint, Shoulder joint
- Offered for: —
- Skip it if: It causes back pain, or you can’t keep your back from arching.
- [ ] Reviewed

### Hips

#### Bridge (`glute-bridge`)

- Position: supine-knees-bent · level: easy · dose: 2 × 10, hold 3 s
- Works: Gluteus maximus, Hamstrings, Erector spinae · moves: Hip joint
- Offered for: Hip & groin: Outer hip pain (gluteal tendinopathy); Back of thigh: Hamstring strain (once it settles); Knee: IT band syndrome; Back of the knee: Hamstring tendon strain (once it settles); Lower back: Lower back pain; Lower back: Sacroiliac joint pain; Buttock: Sacroiliac joint pain; Buttock: Gluteal muscle strain (once it settles)
- Skip it if: It causes pain in your back or the back of the thigh.
- [ ] Reviewed

#### Clamshell (`clamshell`)

- Position: side-lying · level: easy · dose: 2 × 10, each side
- Works: Gluteus medius, Gluteus minimus, Piriformis · moves: Hip joint
- Offered for: Hip & groin: Outer hip pain (gluteal tendinopathy); Knee: Patellofemoral pain; Knee: IT band syndrome; Buttock: Piriformis syndrome; Buttock: Gluteal muscle strain (once it settles)
- Skip it if: It causes pain on the outside of the hip.
- [ ] Reviewed

#### Kneeling hip flexor stretch (`hip-flexor-stretch`)

- Position: kneeling · level: easy · dose: 2 reps, hold 30 s, each side
- Works: Iliopsoas, Rectus femoris, Tensor fasciae latae · moves: Hip joint
- Offered for: —
- Skip it if: Kneeling hurts your knee.
- [ ] Reviewed

#### Figure-four buttock stretch (`figure-four-stretch`)

- Position: supine-knees-bent · level: easy · dose: 2 reps, hold 30 s, each side
- Works: Piriformis, Gluteus maximus, Gluteus medius · moves: Hip joint
- Offered for: Buttock: Piriformis syndrome
- Skip it if: You have had a hip replacement (ask first), or it pinches at the front of the hip.
- [ ] Reviewed

#### Pillow squeeze (`adductor-squeeze`)

- Position: supine-knees-bent · level: easy · dose: 2 × 10, hold 5 s
- Works: Adductors · moves: Hip joint
- Offered for: Hip & groin: Groin strain (once it settles); Front of thigh: Thigh strain (once it settles)
- Skip it if: It causes sharp pain in the groin or inner thigh.
- [ ] Reviewed

#### Lying butterfly stretch (`butterfly-stretch`)

- Position: supine-knees-bent · level: easy · dose: 2 reps, hold 30 s
- Works: Adductors · moves: Hip joint
- Offered for: Hip & groin: Groin strain (once it settles)
- Skip it if: You have had a hip replacement (ask first), or it causes sharp pain in the groin.
- [ ] Reviewed

### Knees

#### Sit to stand (`sit-to-stand`)

- Position: sitting · level: easy · dose: 5 reps
- Works: Quadriceps (group), Gluteus maximus, Hamstrings · moves: Hip joint, Knee joint, Ankle joint
- Offered for: —
- Skip it if: You are unsteady on your feet without someone nearby.
- [ ] Reviewed

#### Mini squat (`mini-squat`)

- Position: standing · level: easy · dose: 5 reps
- Works: Quadriceps (group), Gluteus maximus · moves: Knee joint, Hip joint, Ankle joint
- Offered for: Knee: Patellofemoral pain; Knee: Patellar tendinopathy
- Skip it if: It causes knee pain that lasts after you stop.
- [ ] Reviewed

#### Straight leg raise (`straight-leg-raise`)

- Position: supine · level: easy · dose: 2 × 10, hold 3 s, each side
- Works: Rectus femoris, Vastus medialis, Vastus lateralis, Iliopsoas · moves: Hip joint
- Offered for: Front of thigh: Thigh strain (once it settles); Knee: Patellofemoral pain; Knee: Patellar tendinopathy
- Skip it if: It causes pain in your lower back.
- [ ] Reviewed

#### Lying hamstring stretch (`hamstring-stretch`)

- Position: supine · level: easy · dose: 2 reps, hold 30 s, each side
- Works: Hamstrings, Gastrocnemius · moves: Hip joint, Knee joint
- Offered for: Back of thigh: Hamstring strain (once it settles); Back of thigh: Cramp; Back of the knee: Hamstring tendon strain (once it settles)
- Skip it if: It brings on pain or tingling down the back of the leg.
- [ ] Reviewed

#### Standing thigh stretch (`quad-stretch`)

- Position: standing · level: easy · dose: 2 reps, hold 30 s, each side
- Works: Quadriceps (group) · moves: Knee joint, Hip joint
- Offered for: Front of thigh: Thigh strain (once it settles); Knee: Patellar tendinopathy
- Skip it if: Bending the knee fully is painful, or your balance is poor without support.
- [ ] Reviewed

### Ankles & feet

#### Heel raises (`heel-raise`)

- Position: standing · level: easy · dose: 5 reps
- Works: Gastrocnemius, Soleus · moves: Ankle joint, Toe joints (MTP)
- Offered for: Back of the knee: Calf strain (once it settles); Shin: Shin splints; Calf: Calf strain (once it settles); Calf: Achilles tendinopathy; Ankle: Ankle sprain (once it settles); Heel: Achilles tendinopathy
- Skip it if: It causes sharp pain in the calf or Achilles tendon.
- [ ] Reviewed

#### Ankle circles (`ankle-circles`)

- Position: sitting · level: easy · dose: 10 reps, each side
- Works: Tibialis anterior, Fibularis (peroneal) muscles, Gastrocnemius, Tibialis posterior · moves: Ankle joint, Subtalar & midfoot joints
- Offered for: Calf: Calf strain (once it settles); Ankle: Ankle sprain (once it settles)
- Skip it if: You have a fresh ankle injury that is very swollen or painful to move.
- [ ] Reviewed

#### Wall calf stretch (`calf-stretch`)

- Position: standing · level: easy · dose: 2 reps, hold 30 s, each side
- Works: Gastrocnemius, Soleus · moves: Ankle joint
- Offered for: Back of the knee: Calf strain (once it settles); Shin: Shin splints; Calf: Calf strain (once it settles); Calf: Cramp; Calf: Achilles tendinopathy; Heel: Plantar fasciitis; Heel: Achilles tendinopathy; Heel: Sever’s disease; Heel: Heel bump and bursitis (Haglund’s)
- Skip it if: It causes sharp pain in the calf or Achilles tendon.
- [ ] Reviewed

### Wrists & forearms

#### Wrist flexor stretch (`wrist-flexor-stretch`)

- Position: standing · level: easy · dose: 2 reps, hold 20 s, each side
- Works: Forearm flexors · moves: Wrist joint
- Offered for: Elbow: Golfer’s elbow; Forearm: Overuse / tendon strain
- Skip it if: It causes pain or tingling in the hand.
- [ ] Reviewed

#### Wrist extensor stretch (`wrist-extensor-stretch`)

- Position: standing · level: easy · dose: 2 reps, hold 20 s, each side
- Works: Forearm extensors · moves: Wrist joint
- Offered for: Elbow: Tennis elbow; Forearm: Overuse / tendon strain
- Skip it if: It causes pain or tingling in the hand.
- [ ] Reviewed

## Sources checked

Claude compared the drafts with public NHS and CSP pages on 2026-12-16. This is not a review; it only lines the drafts up with published advice.

- nhs.uk exercise pages: [flexibility](https://www.nhs.uk/live-well/exercise/flexibility-exercises/), [sitting](https://www.nhs.uk/live-well/exercise/sitting-exercises/), [strength](https://www.nhs.uk/live-well/exercise/strength-exercises/). The starting doses of neck turns and the neck side stretch (3 each side, hold 5 s) and of sit to stand, mini squats and heel raises (5) now follow them, and the disclaimer took their advice to add repetitions gradually.
- nhs.uk conditions: [hamstring injury](https://www.nhs.uk/conditions/hamstring-injury/), [sprains and strains](https://www.nhs.uk/conditions/sprains-and-strains/) (rest for the first 2 to 3 days, then keep moving “when you can move the injured area without pain stopping you”: the reason for “once it settles”), [shin splints](https://www.nhs.uk/conditions/shin-splints/), [plantar fasciitis](https://www.nhs.uk/conditions/plantar-fasciitis/), [heel pain](https://www.nhs.uk/conditions/heel-pain/), [tennis elbow](https://www.nhs.uk/conditions/tennis-elbow/), [back pain](https://www.nhs.uk/conditions/back-pain/), [neck pain](https://www.nhs.uk/conditions/neck-pain/), [knee pain](https://www.nhs.uk/conditions/knee-pain/), [tailbone pain](https://www.nhs.uk/conditions/tailbone-coccyx-pain/).
- Chartered Society of Physiotherapy videos for [back](https://www.csp.org.uk/conditions/back-pain/video-exercises-back-pain), [neck](https://www.csp.org.uk/conditions/neck-pain/video-exercises-neck-pain), [knee](https://www.csp.org.uk/conditions/knee-pain/video-exercises-knee-pain) and [shoulder](https://www.csp.org.uk/conditions/shoulder-pain/video-exercises-shoulder-pain) pain: the same kinds of exercise (chin nod, side bend, pelvic tilt, knee to chest, quadriceps and hamstring stretches, straight leg hold, sit to stand, partial squat), without doses.
- Not found in these sources, so still to check: Sever’s disease and Haglund’s bump (not on nhs.uk), the groin exercises, and the timing for each strain beyond the general advice above. NHS inform (Scotland) has detailed exercise sheets but refused automated access.

## After the review

Edit `data/exercises.json` (text, dose, targets) and the `exercises` lists on causes in `data/regions.json`; update the Slovak overlay, run `node tools/i18n.mjs snapshot sk`, `node tools/check.mjs` and `node tools/pages.mjs`. Changing a motion means editing its keyframes (`motion.frames`, angles in degrees on the rig's segments: see `docs/3d-model.md`) and looking at it in the app.
