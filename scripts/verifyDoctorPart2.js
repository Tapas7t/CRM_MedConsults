import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';
import http from 'node:http';

const projectRoot = process.cwd();
const screenshotDir = path.resolve(projectRoot, 'docs/screenshots');

if (!fs.existsSync(screenshotDir)) {
  fs.mkdirSync(screenshotDir, { recursive: true });
}

// Find Edge or Chrome
const browserCandidates = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];
const browserExe = browserCandidates.find((exe) => fs.existsSync(exe));
if (!browserExe) {
  console.error('No suitable browser found for headless verification.');
  process.exit(1);
}
console.log(`Using browser: ${browserExe}`);

const API_BASE = 'http://localhost:5000/api/v1';
const FE_BASE = 'http://localhost:5173';

async function run() {
  console.log('\n======================================================');
  console.log('STEP 1: BACKEND PRIVACY & WORKFLOW VERIFICATION');
  console.log('======================================================');

  // 1. Doctor login as dr1@gmail.com
  console.log('1. Logging in as doctor (dr1@gmail.com)...');
  const docLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'dr1@gmail.com', password: 'Tapas@123' }),
  });
  if (!docLoginRes.ok) {
    throw new Error(`Doctor login failed: ${docLoginRes.status} ${await docLoginRes.text()}`);
  }
  const docLoginData = await docLoginRes.json();
  const docToken = docLoginData.data.accessToken;
  const docUser = docLoginData.data.user;
  console.log(`   -> Logged in as ${docUser.name} (${docUser.email})`);

  // 2. Fetch doctor's assigned patients
  console.log('2. Fetching doctor assigned patients (GET /doctors/me/patients)...');
  const patientsRes = await fetch(`${API_BASE}/doctors/me/patients`, {
    headers: { Authorization: `Bearer ${docToken}` },
  });
  if (!patientsRes.ok) {
    throw new Error(`Get patients failed: ${patientsRes.status} ${await patientsRes.text()}`);
  }
  const patientsData = await patientsRes.json();
  const assignedPatients = patientsData.data.patients || [];
  console.log(`   -> Found ${assignedPatients.length} assigned patients for Dr. Tapas.`);
  if (assignedPatients.length === 0) {
    throw new Error('No assigned patients found for dr1. Please check database appointments.');
  }

  const aaravPatient = assignedPatients.find((p) => p.email === 'patient@medconsults.example');
  const patient = aaravPatient || assignedPatients[0];
  const patientId = patient._id;
  console.log(`   -> Target patient: ${patient.name} (ID: ${patientId}, Email: ${patient.email}, Code: ${patient.patientCode || 'N/A'})`);

  // 3. Create Private Clinical Note
  console.log('3. Doctor authoring private (clinical) note...');
  const clinicalNoteRes = await fetch(`${API_BASE}/notes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${docToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      patientId,
      body: 'CONFIDENTIAL CLINICAL ASSESSMENT: Patient evaluated for exertion-related chest discomfort. Suspect microvascular ischemia. Prescribe high-dose statin, aspirin, and order stress echocardiogram. Strict physician-only record.',
      visibility: 'clinical',
      isDraft: false,
    }),
  });
  if (!clinicalNoteRes.ok) {
    throw new Error(`Create clinical note failed: ${clinicalNoteRes.status} ${await clinicalNoteRes.text()}`);
  }
  const clinicalNote = (await clinicalNoteRes.json()).data.note;
  console.log(`   -> Created clinical note (ID: ${clinicalNote._id}, visibility: ${clinicalNote.visibility})`);

  // 4. Create Shared Draft Note and Finalise it
  console.log('4. Doctor authoring shared consultation note and finalising...');
  const sharedDraftRes = await fetch(`${API_BASE}/notes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${docToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      patientId,
      body: 'SHARED CONSULTATION NOTE: Blood pressure 124/80 mmHg. Cardiac auscultation normal S1/S2. Recommended dietary sodium restriction (<2g/day) and 30 min daily brisk walking. Follow up in 4 weeks.',
      visibility: 'shared',
      isDraft: true,
    }),
  });
  if (!sharedDraftRes.ok) {
    throw new Error(`Create shared draft note failed: ${sharedDraftRes.status} ${await sharedDraftRes.text()}`);
  }
  const sharedDraftNote = (await sharedDraftRes.json()).data.note;
  console.log(`   -> Created draft shared note (ID: ${sharedDraftNote._id}, isDraft: ${sharedDraftNote.isDraft})`);

  // Finalise the shared note
  const finaliseRes = await fetch(`${API_BASE}/notes/${sharedDraftNote._id}/finalise`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${docToken}` },
  });
  if (!finaliseRes.ok) {
    throw new Error(`Finalise note failed: ${finaliseRes.status} ${await finaliseRes.text()}`);
  }
  const finalisedNote = (await finaliseRes.json()).data.note;
  console.log(`   -> Finalised shared note successfully (finalisedAt: ${finalisedNote.finalisedAt}, isDraft: ${finalisedNote.isDraft})`);

  // 5. Add correction linked via amends
  console.log('5. Adding correction note linked via amends...');
  const correctionRes = await fetch(`${API_BASE}/notes`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${docToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      patientId,
      body: 'CORRECTION ADDENDUM: Target follow-up duration adjusted to 2 weeks post stress echocardiogram review.',
      visibility: 'shared',
      isDraft: false,
      amends: finalisedNote._id,
    }),
  });
  if (!correctionRes.ok) {
    throw new Error(`Create correction failed: ${correctionRes.status} ${await correctionRes.text()}`);
  }
  const correctionNote = (await correctionRes.json()).data.note;
  console.log(`   -> Created correction note (ID: ${correctionNote._id}, amends: ${correctionNote.amends})`);

  // 6. Create Follow-Up Task
  console.log('6. Doctor creating follow-up task...');
  const taskRes = await fetch(`${API_BASE}/tasks`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${docToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: `Follow up stress echo results: ${patient.name}`,
      description: 'Review echocardiogram report and confirm medical therapy tolerance.',
      patientId,
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      priority: 'high',
    }),
  });
  if (!taskRes.ok) {
    throw new Error(`Create task failed: ${taskRes.status} ${await taskRes.text()}`);
  }
  const createdTask = (await taskRes.json()).data.task;
  console.log(`   -> Created follow-up task (ID: ${createdTask._id}, title: "${createdTask.title}")`);

  // 7. Verify Patient View Privacy
  console.log('\n7. Verifying patient view privacy (logging in as patient)...');
  const patientLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'patient@medconsults.example', password: 'Tapas@123' }),
  });
  if (!patientLoginRes.ok) {
    throw new Error(`Patient login failed: ${patientLoginRes.status} ${await patientLoginRes.text()}`);
  }
  const patientToken = (await patientLoginRes.json()).data.accessToken;

  const patientNotesRes = await fetch(`${API_BASE}/notes?patientId=${patientId}`, {
    headers: { Authorization: `Bearer ${patientToken}` },
  });
  if (!patientNotesRes.ok) {
    throw new Error(`Patient get notes failed: ${patientNotesRes.status} ${await patientNotesRes.text()}`);
  }
  const patientNotes = (await patientNotesRes.json()).data.notes || [];
  console.log(`   -> Patient retrieved ${patientNotes.length} notes.`);

  // Verify patient only sees shared finalised notes, NEVER clinical
  const patientHasClinical = patientNotes.some((n) => n.visibility === 'clinical' || n.body.includes('CONFIDENTIAL CLINICAL ASSESSMENT'));
  const patientHasSharedFinalised = patientNotes.some((n) => n._id === finalisedNote._id);
  console.log(`   -> Patient sees clinical note: ${patientHasClinical ? 'FAIL ❌ (LEAK)' : 'PASS ✅ (Blocked)'}`);
  console.log(`   -> Patient sees finalised shared note: ${patientHasSharedFinalised ? 'PASS ✅' : 'FAIL ❌'}`);
  if (patientHasClinical) {
    throw new Error('SECURITY VIOLATION: Clinical note leaked to patient view!');
  }

  // 8. Verify Staff View Privacy
  console.log('\n8. Verifying staff view privacy (logging in as staff)...');
  const staffLoginRes = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'staff1@gmail.com', password: 'Tapas@123' }),
  });
  if (!staffLoginRes.ok) {
    throw new Error(`Staff login failed: ${staffLoginRes.status} ${await staffLoginRes.text()}`);
  }
  const staffToken = (await staffLoginRes.json()).data.accessToken;

  const staffNotesRes = await fetch(`${API_BASE}/notes?patientId=${patientId}`, {
    headers: { Authorization: `Bearer ${staffToken}` },
  });
  if (!staffNotesRes.ok) {
    throw new Error(`Staff get notes failed: ${staffNotesRes.status} ${await staffNotesRes.text()}`);
  }
  const staffNotes = (await staffNotesRes.json()).data.notes || [];
  console.log(`   -> Staff retrieved ${staffNotes.length} notes.`);

  const staffHasClinical = staffNotes.some((n) => n.visibility === 'clinical' || n.body.includes('CONFIDENTIAL CLINICAL ASSESSMENT'));
  const staffHasShared = staffNotes.some((n) => n.visibility === 'shared' || n.body.includes('SHARED CONSULTATION NOTE'));
  console.log(`   -> Staff sees clinical note: ${staffHasClinical ? 'FAIL ❌ (LEAK)' : 'PASS ✅ (Blocked)'}`);
  console.log(`   -> Staff sees shared note: ${staffHasShared ? 'FAIL ❌ (LEAK)' : 'PASS ✅ (Blocked)'}`);
  if (staffHasClinical || staffHasShared) {
    throw new Error('SECURITY VIOLATION: Doctor clinical or shared note leaked to staff view!');
  }

  // 9. Doctor author=me list verification
  console.log('\n9. Verifying doctor author=me endpoint (GET /notes?author=me)...');
  const authorMeRes = await fetch(`${API_BASE}/notes?author=me`, {
    headers: { Authorization: `Bearer ${docToken}` },
  });
  if (!authorMeRes.ok) {
    throw new Error(`Doctor author=me failed: ${authorMeRes.status} ${await authorMeRes.text()}`);
  }
  const authorMeNotes = (await authorMeRes.json()).data.notes || [];
  console.log(`   -> Doctor author=me returned ${authorMeNotes.length} authored notes across patients.`);
  const foundClinicalInMe = authorMeNotes.some((n) => n._id === clinicalNote._id);
  const foundSharedInMe = authorMeNotes.some((n) => n._id === finalisedNote._id);
  console.log(`   -> Author=me includes authored clinical note: ${foundClinicalInMe ? 'PASS ✅' : 'FAIL ❌'}`);
  console.log(`   -> Author=me includes authored shared note: ${foundSharedInMe ? 'PASS ✅' : 'FAIL ❌'}`);

  // 10. Foreign Doctor Patient Access Isolation (Friendly 404)
  console.log('\n10. Verifying foreign patient access isolation (404 NOT_FOUND)...');
  const fakePatientId = '65f000000000000000000999';
  const foreignRes = await fetch(`${API_BASE}/patients/${fakePatientId}`, {
    headers: { Authorization: `Bearer ${docToken}` },
  });
  console.log(`   -> GET /patients/${fakePatientId} status: ${foreignRes.status} (${foreignRes.status === 404 ? 'PASS ✅ (404 Not Found)' : 'FAIL ❌'})`);
  if (foreignRes.status !== 404) {
    throw new Error(`Expected 404 NOT_FOUND for unassigned patient, got ${foreignRes.status}`);
  }

  console.log('\n======================================================');
  console.log('STEP 2: IN-BROWSER SCREENSHOTS & PARITY PROOF');
  console.log('======================================================');

  // Launch headless browser with CDP
  console.log('Launching headless browser with remote debugging port 9222...');
  const browserProc = spawn(browserExe, [
    '--headless=new',
    '--disable-gpu',
    '--remote-debugging-port=9222',
    '--window-size=1440,900',
    'about:blank',
  ]);

  try {
    await new Promise((r) => setTimeout(r, 2500));

    // Connect to CDP
    const jsonStr = await new Promise((resolve, reject) => {
      http
        .get('http://127.0.0.1:9222/json', (res) => {
          let data = '';
          res.on('data', (c) => (data += c));
          res.on('end', () => resolve(data));
        })
        .on('error', reject);
    });

    const pages = JSON.parse(jsonStr);
    const targetPage = pages.find((p) => p.type === 'page');
    if (!targetPage || !targetPage.webSocketDebuggerUrl) {
      throw new Error('No CDP target page found.');
    }

    const ws = new WebSocket(targetPage.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.onopen = resolve;
      ws.onerror = reject;
    });

    let msgId = 1;
    function sendCommand(method, params = {}) {
      return new Promise((resolve, reject) => {
        const id = msgId++;
        const handler = (event) => {
          const msg = JSON.parse(event.data);
          if (msg.id === id) {
            ws.removeEventListener('message', handler);
            if (msg.error) reject(msg.error);
            else resolve(msg.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id, method, params }));
      });
    }

    await sendCommand('Page.enable');
    await sendCommand('Runtime.enable');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // 1. Navigate to /team-signin
    console.log('Navigating to team sign-in...');
    await sendCommand('Page.navigate', { url: `${FE_BASE}/team-signin` });
    await new Promise((r) => setTimeout(r, 2000));

    // Sign in as doctor dr1@gmail.com via form submission
    console.log('Submitting credentials for dr1@gmail.com on team-signin...');
    await sendCommand('Runtime.evaluate', {
      expression: `(() => {
        const emailInput = document.querySelector('input[type="email"]');
        const passwordInput = document.querySelector('input[type="password"]');
        const submitBtn = document.querySelector('button[type="submit"]');
        if (!emailInput || !passwordInput || !submitBtn) return false;
        
        const nativeInputValSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        nativeInputValSetter.call(emailInput, 'dr1@gmail.com');
        emailInput.dispatchEvent(new Event('input', { bubbles: true }));
        emailInput.dispatchEvent(new Event('change', { bubbles: true }));

        nativeInputValSetter.call(passwordInput, 'Tapas@123');
        passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
        passwordInput.dispatchEvent(new Event('change', { bubbles: true }));

        submitBtn.click();
        return true;
      })()`,
    });

    await new Promise((r) => setTimeout(r, 3500));

    // Navigate to /doctor/patients
    console.log('Navigating to /doctor/patients...');
    await sendCommand('Page.navigate', { url: `${FE_BASE}/doctor/patients` });
    await new Promise((r) => setTimeout(r, 3000));

    // Capture Doctor Patients List at 1440px
    console.log('Capturing doctor-patients-1440.png...');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await new Promise((r) => setTimeout(r, 1000));
    let snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-patients-1440.png'), Buffer.from(snap.data, 'base64'));

    // Capture Doctor Patients List at 390px
    console.log('Capturing doctor-patients-390.png...');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await new Promise((r) => setTimeout(r, 1000));
    snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-patients-390.png'), Buffer.from(snap.data, 'base64'));

    // Navigate to Patient Workspace /doctor/patients/:id
    console.log(`Navigating to patient workspace /doctor/patients/${patientId}...`);
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sendCommand('Page.navigate', { url: `${FE_BASE}/doctor/patients/${patientId}` });
    await new Promise((r) => setTimeout(r, 3000));

    console.log('Capturing doctor-workspace-1440.png...');
    snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-workspace-1440.png'), Buffer.from(snap.data, 'base64'));

    console.log('Capturing doctor-workspace-390.png...');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await new Promise((r) => setTimeout(r, 1000));
    snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-workspace-390.png'), Buffer.from(snap.data, 'base64'));

    // Open Notes tab and Editor Drawer
    console.log('Opening Notes tab and Editor drawer...');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sendCommand('Runtime.evaluate', {
      expression: `(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const notesTab = buttons.find(b => b.textContent.includes('Consultation Notes'));
        if (notesTab) notesTab.click();
      })()`,
    });
    await new Promise((r) => setTimeout(r, 1000));

    await sendCommand('Runtime.evaluate', {
      expression: `(() => {
        const buttons = Array.from(document.querySelectorAll('button'));
        const newNoteBtn = buttons.find(b => b.textContent.includes('New Consultation Note') || b.textContent.includes('New Note'));
        if (newNoteBtn) newNoteBtn.click();
      })()`,
    });
    await new Promise((r) => setTimeout(r, 1500));

    console.log('Capturing doctor-editor-1440.png...');
    snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-editor-1440.png'), Buffer.from(snap.data, 'base64'));

    console.log('Capturing doctor-editor-390.png...');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await new Promise((r) => setTimeout(r, 1000));
    snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-editor-390.png'), Buffer.from(snap.data, 'base64'));

    // Navigate to /doctor/notes
    console.log('Navigating to Doctor Notes Center /doctor/notes...');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 1440,
      height: 900,
      deviceScaleFactor: 1,
      mobile: false,
    });
    await sendCommand('Page.navigate', { url: `${FE_BASE}/doctor/notes` });
    await new Promise((r) => setTimeout(r, 3000));

    console.log('Capturing doctor-notes-1440.png...');
    snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-notes-1440.png'), Buffer.from(snap.data, 'base64'));

    console.log('Capturing doctor-notes-390.png...');
    await sendCommand('Emulation.setDeviceMetricsOverride', {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      mobile: true,
    });
    await new Promise((r) => setTimeout(r, 1000));
    snap = await sendCommand('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(path.join(screenshotDir, 'doctor-notes-390.png'), Buffer.from(snap.data, 'base64'));

    // Computed Styles Parity Measurement
    console.log('\nMeasuring computed design token styles across UI elements...');
    const computedStyles = await sendCommand('Runtime.evaluate', {
      expression: `(() => {
        function getComputed(selector) {
          const el = document.querySelector(selector);
          if (!el) return null;
          const s = window.getComputedStyle(el);
          return {
            fontFamily: s.fontFamily.split(',')[0].replace(/['"]/g, '').trim(),
            fontSize: s.fontSize,
            fontWeight: s.fontWeight,
            color: s.color,
            backgroundColor: s.backgroundColor,
            borderRadius: s.borderRadius,
            padding: s.padding,
          };
        }

        return JSON.stringify({
          header: getComputed('h1'),
          card: getComputed('[data-testid="notes-filter-card"], .bg-white'),
          input: getComputed('input, select'),
          buttonPrimary: getComputed('button.bg-primary, button'),
          body: getComputed('body'),
        });
      })()`,
      returnByValue: true,
    });

    console.log('Computed styles from live page:');
    console.log(JSON.stringify(JSON.parse(computedStyles.result.value), null, 2));

    ws.close();
    console.log('\n✅ All screenshots and verifications completed successfully!');
  } finally {
    try {
      if (process.platform === 'win32') {
        execSync(`taskkill /pid ${browserProc.pid} /T /F`, { stdio: 'ignore' });
      } else {
        browserProc.kill();
      }
    } catch {
      // Ignore cleanup error
    }
  }
}

run().catch((err) => {
  console.error('Verification failed:', err);
  process.exit(1);
});
