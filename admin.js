import { initializeApp }              from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged }
                                       from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, addDoc, setDoc, updateDoc, deleteDoc, getDocs, onSnapshot }
                                       from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// ── Firebase Init ─────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey:            "AIzaSyCYUaiHi3goLjhXjdMnZYF9Sv42BR6TzKA",
  authDomain:        "ajith-portfolio-e8ace.firebaseapp.com",
  projectId:         "ajith-portfolio-e8ace",
  storageBucket:     "ajith-portfolio-e8ace.firebasestorage.app",
  messagingSenderId: "88939116848",
  appId:             "1:88939116848:web:8776dc0e351b0db22cb0f5",
  measurementId:     "G-K69YMK91ZC"
};

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// ── State ─────────────────────────────────────────────────────────────────────
let editingSkillId   = null;
let editingProjectId = null;
const skillsMap      = {};
const projectsMap    = {};
let unsubSkills      = null;
let unsubProjects    = null;
let unsubAbout       = null;

// ── Toast ─────────────────────────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className   = `toast show ${type}`;
  setTimeout(() => { t.className = 'toast'; }, 3200);
}

// ── Auth State ────────────────────────────────────────────────────────────────
onAuthStateChanged(auth, user => {
  document.getElementById('loginScreen').hidden  =  !!user;
  document.getElementById('dashboard').hidden    = !user;
  if (user)  initDashboard();
  else       teardown();
});

// ── Login ─────────────────────────────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const email    = document.getElementById('loginEmail').value.trim();
  const password = document.getElementById('loginPassword').value;
  const btn      = document.getElementById('loginBtn');
  const errEl    = document.getElementById('loginError');
  btn.textContent = 'Logging in…';
  btn.disabled    = true;
  errEl.textContent = '';
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch {
    errEl.textContent   = 'Invalid email or password.';
    btn.textContent     = 'Login';
    btn.disabled        = false;
  }
});

// ── Logout ────────────────────────────────────────────────────────────────────
document.getElementById('logoutBtn').addEventListener('click', () => signOut(auth));

// ── Sidebar Navigation ────────────────────────────────────────────────────────
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
    item.classList.add('active');
    const sec = item.dataset.section;
    document.querySelectorAll('.section-panel').forEach(p => p.hidden = true);
    document.getElementById(`${sec}Panel`).hidden = false;
  });
});

// ── Modal Close ───────────────────────────────────────────────────────────────
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).hidden = true;
  });
});
document.querySelectorAll('.modal-overlay').forEach(overlay => {
  overlay.addEventListener('click', e => {
    if (e.target === overlay) overlay.hidden = true;
  });
});

// ── Init Dashboard ────────────────────────────────────────────────────────────
function initDashboard() {
  listenAbout();
  listenSkills();
  listenProjects();
  listenContact();
}

function teardown() {
  unsubAbout?.();
  unsubSkills?.();
  unsubProjects?.();
}

// ═══════════════════════════════════════════════════════
//  ABOUT
// ═══════════════════════════════════════════════════════
function listenAbout() {
  unsubAbout = onSnapshot(doc(db, 'portfolio', 'about'), snap => {
    if (!snap.exists()) return;
    const d = snap.data();
    document.getElementById('aboutName').value    = d.name       || '';
    document.getElementById('aboutTitle').value   = d.title      || '';
    document.getElementById('aboutTagline').value = d.tagline    || '';
    document.getElementById('aboutText').value    = d.aboutText  || '';
    // Also refresh contact fields (same doc)
    document.getElementById('contactEmail').value    = d.email    || '';
    document.getElementById('contactGithub').value   = d.github   || '';
    document.getElementById('contactLinkedin').value = d.linkedin || '';
  });
}

document.getElementById('aboutForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await setDoc(doc(db, 'portfolio', 'about'), {
      name:      document.getElementById('aboutName').value.trim(),
      title:     document.getElementById('aboutTitle').value.trim(),
      tagline:   document.getElementById('aboutTagline').value.trim(),
      aboutText: document.getElementById('aboutText').value.trim(),
    }, { merge: true });
    showToast('About updated');
  } catch (err) {
    showToast('Failed to save: ' + err.message, 'error');
  }
});

// ═══════════════════════════════════════════════════════
//  CONTACT
// ═══════════════════════════════════════════════════════
function listenContact() { /* shared with listenAbout via same doc */ }

document.getElementById('contactForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await setDoc(doc(db, 'portfolio', 'about'), {
      email:    document.getElementById('contactEmail').value.trim(),
      github:   document.getElementById('contactGithub').value.trim(),
      linkedin: document.getElementById('contactLinkedin').value.trim(),
    }, { merge: true });
    showToast('Contact updated');
  } catch (err) {
    showToast('Failed to save: ' + err.message, 'error');
  }
});

// ═══════════════════════════════════════════════════════
//  SKILLS
// ═══════════════════════════════════════════════════════
function listenSkills() {
  unsubSkills = onSnapshot(collection(db, 'skills'), snap => {
    // Update map
    Object.keys(skillsMap).forEach(k => delete skillsMap[k]);
    snap.forEach(d => { skillsMap[d.id] = { id: d.id, ...d.data() }; });

    const rows = Object.values(skillsMap).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const tbody = document.getElementById('skillsTableBody');

    if (rows.length === 0) {
      tbody.innerHTML = '<tr><td colspan="3" style="text-align:center;padding:24px;color:#8892a4;">No skills yet — click "+ Add Skill"</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(s => `
      <tr>
        <td style="font-weight:600;">${s.name}</td>
        <td>
          <div class="level-bar">
            <div class="level-track" style="flex:1;height:8px;background:#2a2a50;border-radius:4px;overflow:hidden;">
              <div class="level-fill" style="width:${s.level}%;height:100%;background:linear-gradient(90deg,#c9a84c,#e8c77d);border-radius:4px;"></div>
            </div>
            <span>${s.level}%</span>
          </div>
        </td>
        <td class="actions">
          <button class="btn-edit"   onclick="openEditSkill('${s.id}')">✏️ Edit</button>
          <button class="btn-delete" onclick="confirmDeleteSkill('${s.id}')">🗑️ Delete</button>
        </td>
      </tr>`).join('');
  });
}

// Open modal to add skill
document.getElementById('addSkillBtn').addEventListener('click', () => {
  editingSkillId = null;
  document.getElementById('skillModalTitle').textContent = 'Add Skill';
  document.getElementById('skillName').value  = '';
  document.getElementById('skillLevel').value = 80;
  document.getElementById('skillLevelVal').textContent = '80%';
  document.getElementById('skillModal').hidden = false;
  document.getElementById('skillName').focus();
});

// Open modal to edit skill
window.openEditSkill = (id) => {
  const s = skillsMap[id];
  if (!s) return;
  editingSkillId = id;
  document.getElementById('skillModalTitle').textContent = 'Edit Skill';
  document.getElementById('skillName').value  = s.name;
  document.getElementById('skillLevel').value = s.level;
  document.getElementById('skillLevelVal').textContent = s.level + '%';
  document.getElementById('skillModal').hidden = false;
  document.getElementById('skillName').focus();
};

// Range slider label
document.getElementById('skillLevel').addEventListener('input', e => {
  document.getElementById('skillLevelVal').textContent = e.target.value + '%';
});

// Save skill
document.getElementById('skillForm').addEventListener('submit', async e => {
  e.preventDefault();
  const data = {
    name:  document.getElementById('skillName').value.trim(),
    level: parseInt(document.getElementById('skillLevel').value),
    order: Date.now(),
  };
  try {
    if (editingSkillId) {
      await updateDoc(doc(db, 'skills', editingSkillId), data);
      showToast('Skill updated');
    } else {
      await addDoc(collection(db, 'skills'), data);
      showToast('Skill added');
    }
    document.getElementById('skillModal').hidden = true;
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
});

// Delete skill
window.confirmDeleteSkill = async (id) => {
  const s = skillsMap[id];
  if (!s || !confirm(`Delete skill "${s.name}"?`)) return;
  try {
    await deleteDoc(doc(db, 'skills', id));
    showToast('Skill deleted');
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
};

// ═══════════════════════════════════════════════════════
//  PROJECTS
// ═══════════════════════════════════════════════════════
function listenProjects() {
  unsubProjects = onSnapshot(collection(db, 'projects'), snap => {
    Object.keys(projectsMap).forEach(k => delete projectsMap[k]);
    snap.forEach(d => { projectsMap[d.id] = { id: d.id, ...d.data() }; });

    const list = Object.values(projectsMap).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
    const container = document.getElementById('projectsList');

    if (list.length === 0) {
      container.innerHTML = '<p style="color:#8892a4;text-align:center;padding:24px;">No projects yet — click "+ Add Project"</p>';
      return;
    }

    container.innerHTML = list.map(p => `
      <div class="project-admin-card">
        <div class="project-admin-info">
          <h3>${p.title}</h3>
          <p>${p.description || ''}</p>
          <div class="tech-tags-admin">${(p.tech || []).map(t => `<span>${t}</span>`).join('')}</div>
          ${p.link ? `<a href="${p.link}" target="_blank" class="project-link">🔗 ${p.link}</a>` : ''}
        </div>
        <div class="project-admin-actions">
          <button class="btn-edit"   onclick="openEditProject('${p.id}')">✏️ Edit</button>
          <button class="btn-delete" onclick="confirmDeleteProject('${p.id}')">🗑️ Delete</button>
        </div>
      </div>`).join('');
  });
}

// Open modal to add project
document.getElementById('addProjectBtn').addEventListener('click', () => {
  editingProjectId = null;
  document.getElementById('projModalTitle').textContent = 'Add Project';
  document.getElementById('projTitle').value       = '';
  document.getElementById('projDescription').value = '';
  document.getElementById('projTech').value        = '';
  document.getElementById('projLink').value        = '';
  document.getElementById('projectModal').hidden   = false;
  document.getElementById('projTitle').focus();
});

// Open modal to edit project
window.openEditProject = (id) => {
  const p = projectsMap[id];
  if (!p) return;
  editingProjectId = id;
  document.getElementById('projModalTitle').textContent = 'Edit Project';
  document.getElementById('projTitle').value       = p.title       || '';
  document.getElementById('projDescription').value = p.description || '';
  document.getElementById('projTech').value        = (p.tech || []).join(', ');
  document.getElementById('projLink').value        = p.link        || '';
  document.getElementById('projectModal').hidden   = false;
  document.getElementById('projTitle').focus();
};

// Save project
document.getElementById('projectForm').addEventListener('submit', async e => {
  e.preventDefault();
  const techRaw = document.getElementById('projTech').value;
  const data = {
    title:       document.getElementById('projTitle').value.trim(),
    description: document.getElementById('projDescription').value.trim(),
    tech:        techRaw.split(',').map(t => t.trim()).filter(Boolean),
    link:        document.getElementById('projLink').value.trim(),
    order:       Date.now(),
  };
  try {
    if (editingProjectId) {
      await updateDoc(doc(db, 'projects', editingProjectId), data);
      showToast('Project updated');
    } else {
      await addDoc(collection(db, 'projects'), data);
      showToast('Project added');
    }
    document.getElementById('projectModal').hidden = true;
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
});

// Delete project
window.confirmDeleteProject = async (id) => {
  const p = projectsMap[id];
  if (!p || !confirm(`Delete project "${p.title}"?`)) return;
  try {
    await deleteDoc(doc(db, 'projects', id));
    showToast('Project deleted');
  } catch (err) {
    showToast('Error: ' + err.message, 'error');
  }
};
