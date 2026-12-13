# Assets Documentation

## Overview & Integrity Statement
All imagery utilized across MedConsults CRM is strictly illustrative and depicts fictional individuals and clinical mockups. No real clinicians, patients, medical council registration identities, or active healthcare facility patients are shown. All visual assets serve purely functional, navigational, and illustrative purposes within the user interface.

## Media & Image Assets

### Hero Scene Assets
- **`frontend/src/assets/images/doctors-hero-1200.webp`**
  - **Purpose**: Primary desktop hero foreground layer featuring three clinicians in professional medical attire. Displayed as a layered cut-out with transparent alpha channel standing on the ambient mint glow within the interactive 3D parallax scene.
  - **Dimensions**: 1200 × 800 px (scaled from 1024 × 682 px original)
  - **Format**: WebP with preserved alpha channel and stripped metadata (no EXIF, XMP, ICC, or provenance data)
  - **Size Budget**: ≤ 200 KB

- **`frontend/src/assets/images/doctors-hero-640.webp`**
  - **Purpose**: Mobile and responsive srcset alternative for the hero foreground clinician cut-out.
  - **Dimensions**: 640 × 426 px
  - **Format**: WebP with preserved alpha channel and stripped metadata
  - **Size Budget**: ≤ 200 KB

### Clinical Specialty Photographs
Located in `frontend/public/specialties/`:
- **`cardiology.jpg`**: Stethoscope and clinical cardiac checkup desk illustration.
- **`dermatology.jpg`**: Dermatologist assessing skin health.
- **`orthopedics.jpg`**: Joint examination and physical therapy consultation.
- **`pediatrics.jpg`**: Pediatrician examining a child patient.
- **`general-medicine.jpg`**: Primary physician in clinical consultation suite.
- **`gynecology.jpg`**: Maternal care and clinical consultation setting.
- **`ent.jpg`**: Otolaryngologist examining ear and sinus canal with clinical otoscope.
- **`neurology.jpg`**: Neurologist conducting cognitive nerve examination.

### Workflow Step Thumbnails
Located in `frontend/public/steps/`:
- **`step-doctor.jpg`**: Step 01 thumbnail — Doctor consultation and stethoscope examination.
- **`step-slot.jpg`**: Step 02 thumbnail — Doctor in scrubs with stethoscope looking at consultation schedule.
- **`step-queue.jpg`**: Step 03 thumbnail — Patient holding smartphone with digital OPD token display.
- **`step-pay.jpg`**: Step 04 thumbnail — In-person reception check-in and clinic counter payment.

## Optimization & Privacy Standards
1. **Metadata Stripping**: All generated WebP outputs have EXIF, XMP, ICC, and provenance metadata stripped by the image pipeline (`npm run images:optimize`).
2. **Local Repository Exclusions**: Original working source files are placed in `frontend/src/assets/source/` and excluded locally via `.git/info/exclude`.
3. **HTML Performance Standards**: Every `img` element specifies explicit `width` and `height`, semantic `alt` text (or `alt=""` for decorative layers), `decoding="async"`, `loading="lazy"` for below-the-fold assets, and `fetchpriority="high"` for the hero photo.
4. **Budget**: Hero images remain under 200 KB per size variant, with total home page image payload constrained under 1.2 MB.
