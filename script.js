import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged }
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, addDoc, setDoc, updateDoc, deleteDoc, onSnapshot }
  from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

// ── Firebase Init ─────────────────────────────────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyCYUaiHi3goLjhXjdMnZYF9Sv42BR6TzKA",
  authDomain: "ajith-portfolio-e8ace.firebaseapp.com",
  projectId: "ajith-portfolio-e8ace",
  storageBucket: "ajith-portfolio-e8ace.firebasestorage.app",
  messagingSenderId: "88939116848",
  appId: "1:88939116848:web:8776dc0e351b0db22cb0f5",
  measurementId: "G-K69YMK91ZC"
};

const app  = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db   = getFirestore(app);

// ── SVG Icons ─────────────────────────────────────────────────────────────────
const ICON = {
  edit:   '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>',
  trash:  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
  link:   '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>',
};

// ── State ─────────────────────────────────────────────────────────────────────
let isAdmin = false;
let pendingAction = null;          // callback to run after login
let editingSkillId = null;
let editingProjectId = null;
const skillsCache = {};
const projectsCache = {};
let aboutCache = {};

// ── Fallback data ─────────────────────────────────────────────────────────────
const defaultSkills = [
  { id: "default_skill_1", name: "HTML", level: 90, order: 1 },
  { id: "default_skill_2", name: "CSS", level: 90, order: 2 },
  { id: "default_skill_3", name: "React", level: 85, order: 3 },
  { id: "default_skill_4", name: "Node.js", level: 80, order: 4 },
  { id: "default_skill_5", name: "Python", level: 75, order: 5 },
  { id: "default_skill_6", name: "SQL", level: 70, order: 6 },
];

const defaultProjects = [
  { id: "default_proj_1", title: "E-Commerce Dashboard", description: "A full-featured admin dashboard with analytics and order management.", tech: ["React","TypeScript","Tailwind"], link: "https://github.com/Ajith1303", order: 1 },
  { id: "default_proj_2", title: "Weather App", description: "A sleek weather app with location-based forecasts and interactive maps.", tech: ["React","API","CSS"], link: "https://github.com/Ajith1303", order: 2 },
  { id: "default_proj_3", title: "Task Manager", description: "A productivity tool with drag-and-drop tasks and team collaboration.", tech: ["Node.js","MongoDB","React"], link: "https://github.com/Ajith1303", order: 3 },
  { id: "default_proj_4", title: "Portfolio Website", description: "This portfolio — a responsive, dark-themed personal site.", tech: ["HTML","CSS","JS"], link: "https://github.com/Ajith1303", order: 4 },
];

// ── Toast ─────────────────────────────────────────────────────────────────────
function toast(msg, type = 'success') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = `p-toast show ${type}`;
  setTimeout(() => { t.className = 'p-toast'; }, 3000);
}

// ── Auth State ────────────────────────────────────────────────────────────────
onAuthStateChanged(auth, user => {
  isAdmin = !!user;
  document.querySelectorAll('.admin-only').forEach(el => {
    el.style.display = isAdmin ? 'inline-flex' : 'none';
  });
  
  // Footer lock icon indicator
  const secretBtn = document.getElementById('adminSecretBtn');
  if (secretBtn) {
    secretBtn.title = isAdmin ? "Admin (Logged In) - Click to Logout" : "Admin Login";
    secretBtn.style.opacity = isAdmin ? "0.85" : "0.15";
    secretBtn.style.color = isAdmin ? "#9b5de5" : "#e8eaf0";
  }

  // Re-render skills & projects to show/hide edit & trash buttons
  renderSkills(Object.values(skillsCache).length ? Object.values(skillsCache) : defaultSkills);
  renderProjects(Object.values(projectsCache).length ? Object.values(projectsCache) : defaultProjects);
});

// ── Footer Secret Lock Click ──────────────────────────────────────────────────
document.getElementById('adminSecretBtn')?.addEventListener('click', () => {
  if (isAdmin) {
    if (confirm("Do you want to logout from Admin mode?")) {
      signOut(auth).then(() => toast('Logged out successfully'));
    }
  } else {
    document.getElementById('loginModal').hidden = false;
    document.getElementById('loginEmail').focus();
  }
});

// ── Require Admin (login gate) ────────────────────────────────────────────────
function requireAdmin(callback) {
  if (isAdmin) { callback(); return; }
  pendingAction = callback;
  document.getElementById('loginModal').hidden = false;
  document.getElementById('loginEmail').focus();
}

// ── Login ─────────────────────────────────────────────────────────────────────
document.getElementById('loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  const btn = document.getElementById('loginBtn');
  const errEl = document.getElementById('loginError');
  btn.textContent = 'Logging in...';
  btn.disabled = true;
  errEl.textContent = '';
  try {
    await signInWithEmailAndPassword(auth,
      document.getElementById('loginEmail').value.trim(),
      document.getElementById('loginPassword').value
    );
    document.getElementById('loginModal').hidden = true;
    document.getElementById('loginForm').reset();
    toast('Logged in successfully');
    if (pendingAction) { pendingAction(); pendingAction = null; }
  } catch {
    errEl.textContent = 'Invalid email or password.';
  }
  btn.textContent = 'Login';
  btn.disabled = false;
});

// ── Modal Close ───────────────────────────────────────────────────────────────
document.querySelectorAll('[data-close]').forEach(btn => {
  btn.addEventListener('click', () => {
    document.getElementById(btn.dataset.close).hidden = true;
  });
});
document.querySelectorAll('.p-modal-overlay').forEach(ov => {
  ov.addEventListener('click', e => { if (e.target === ov) ov.hidden = true; });
});

// ── Render Skills ─────────────────────────────────────────────────────────────
function renderSkills(skills) {
  const grid = document.getElementById('skillsGrid');
  if (!grid) return;
  grid.innerHTML = skills.map(s => {
    const itemActions = isAdmin
      ? `<div class="item-actions">
           <button class="item-edit-btn" data-edit-skill="${s.id}" title="Edit Skill">${ICON.edit}</button>
           <button class="item-del-btn" data-del-skill="${s.id}" title="Delete Skill">${ICON.trash}</button>
         </div>`
      : '';
    return `
      <div class="skill-item">
        <label>
          <span>${s.name}</span>
          <span class="skill-right">${s.level}%${itemActions}</span>
        </label>
        <div class="skill-bar"><div class="skill-fill" style="width:${s.level}%"></div></div>
      </div>`;
  }).join('');

  if (isAdmin) {
    grid.querySelectorAll('[data-edit-skill]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        openEditSkill(btn.dataset.editSkill);
      });
    });
    grid.querySelectorAll('[data-del-skill]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        deleteSkill(btn.dataset.delSkill);
      });
    });
  }
}

// ── Render Projects ───────────────────────────────────────────────────────────
function renderProjects(projects) {
  const grid = document.getElementById('projectsGrid');
  if (!grid) return;
  grid.innerHTML = projects.map(p => {
    const cardActions = isAdmin
      ? `<div class="card-actions">
           <button class="item-edit-btn" data-edit-proj="${p.id}" title="Edit Project">${ICON.edit}</button>
           <button class="item-del-btn" data-del-proj="${p.id}" title="Delete Project">${ICON.trash}</button>
         </div>`
      : '';

    return `
      <div class="project-card">
        <div class="card-top-row">
          <h3>${p.title}</h3>
          ${cardActions}
        </div>
        <p>${p.description}</p>
        <div class="tech-tags">${(p.tech || []).map(t => `<span class="tech-tag">${t}</span>`).join('')}</div>
        ${p.link && p.link !== '#' ? `<a href="${p.link}" target="_blank" class="project-ext-link">${ICON.link} View Project</a>` : ''}
      </div>`;
  }).join('');

  if (isAdmin) {
    grid.querySelectorAll('[data-edit-proj]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        openEditProject(btn.dataset.editProj);
      });
    });
    grid.querySelectorAll('[data-del-proj]').forEach(btn => {
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        deleteProject(btn.dataset.delProj);
      });
    });
  }
}

// Show defaults immediately
renderSkills(defaultSkills);
renderProjects(defaultProjects);

// ── Firestore: About listener ─────────────────────────────────────────────────
onSnapshot(doc(db, 'portfolio', 'about'), snap => {
  if (!snap.exists()) return;
  aboutCache = snap.data();
  const d = aboutCache;
  const heroName    = document.getElementById('heroName');
  const heroTitle   = document.getElementById('heroTitle');
  const heroTagline = document.getElementById('heroTagline');
  const aboutText   = document.getElementById('aboutText');
  if (d.name    && heroName)    heroName.textContent    = d.name;
  if (d.title   && heroTitle)   heroTitle.textContent   = d.title;
  if (d.tagline && heroTagline) heroTagline.textContent = d.tagline;
  if (d.aboutText && aboutText) aboutText.textContent   = d.aboutText;
  if (d.email) {
    document.querySelectorAll('.hero-hire-btn').forEach(el => el.href = `mailto:${d.email}`);
    const em = document.querySelector('.contact-email-link');
    if (em) { em.href = `mailto:${d.email}`; em.querySelector('span').textContent = d.email; }
  }
  if (d.github)   { const el = document.querySelector('.contact-github-link');   if (el) el.href = d.github; }
  if (d.linkedin) { const el = document.querySelector('.contact-linkedin-link'); if (el) el.href = d.linkedin; }
});

// ── Firestore: Skills listener ────────────────────────────────────────────────
onSnapshot(collection(db, 'skills'), snap => {
  Object.keys(skillsCache).forEach(k => delete skillsCache[k]);

  if (snap.empty) {
    defaultSkills.forEach(s => { skillsCache[s.id] = s; });
    renderSkills(defaultSkills);
    return;
  }

  snap.forEach(d => { skillsCache[d.id] = { id: d.id, ...d.data() }; });
  const list = Object.values(skillsCache).sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  renderSkills(list);
});

// ── Firestore: Projects listener ──────────────────────────────────────────────
onSnapshot(collection(db, 'projects'), snap => {
  Object.keys(projectsCache).forEach(k => delete projectsCache[k]);
  
  if (snap.empty) {
    // If Firestore has no projects yet, show default projects
    defaultProjects.forEach(p => { projectsCache[p.id] = p; });
    renderProjects(defaultProjects);
    return;
  }

  // Load Firestore projects
  const firestoreProjects = [];
  const firestoreTitles = new Set();
  snap.forEach(d => {
    const data = d.data();
    projectsCache[d.id] = { id: d.id, ...data };
    firestoreProjects.push(projectsCache[d.id]);
    if (data.title) firestoreTitles.add(data.title.trim().toLowerCase());
  });

  // Preserve default projects that haven't been added/overwritten in Firestore
  const remainingDefaults = defaultProjects.filter(dp => !firestoreTitles.has(dp.title.trim().toLowerCase()));
  remainingDefaults.forEach(dp => { projectsCache[dp.id] = dp; });

  const allProjects = [...remainingDefaults, ...firestoreProjects];
  allProjects.sort((a, b) => (a.order ?? 999) - (b.order ?? 999));
  renderProjects(allProjects);
});

// ═══════════════════════════════════════════════════════════════════════════════
//  INLINE EDIT — ABOUT
// ═══════════════════════════════════════════════════════════════════════════════
document.querySelector('[data-edit="about"]').addEventListener('click', () => {
  requireAdmin(() => {
    document.getElementById('editAboutName').value    = aboutCache.name     || document.getElementById('heroName').textContent;
    document.getElementById('editAboutTitle').value   = aboutCache.title    || document.getElementById('heroTitle').textContent;
    document.getElementById('editAboutTagline').value = aboutCache.tagline  || document.getElementById('heroTagline').textContent;
    document.getElementById('editAboutText').value    = aboutCache.aboutText || document.getElementById('aboutText').textContent;
    document.getElementById('aboutModal').hidden = false;
  });
});

document.getElementById('aboutForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await setDoc(doc(db, 'portfolio', 'about'), {
      name:      document.getElementById('editAboutName').value.trim(),
      title:     document.getElementById('editAboutTitle').value.trim(),
      tagline:   document.getElementById('editAboutTagline').value.trim(),
      aboutText: document.getElementById('editAboutText').value.trim(),
    }, { merge: true });
    document.getElementById('aboutModal').hidden = true;
    toast('About updated');
  } catch (err) { toast('Error: ' + err.message, 'error'); }
});

// ═══════════════════════════════════════════════════════════════════════════════
//  INLINE EDIT — CONTACT
// ═══════════════════════════════════════════════════════════════════════════════
document.querySelector('[data-edit="contact"]').addEventListener('click', () => {
  requireAdmin(() => {
    document.getElementById('editContactEmail').value    = aboutCache.email    || '';
    document.getElementById('editContactGithub').value   = aboutCache.github   || '';
    document.getElementById('editContactLinkedin').value = aboutCache.linkedin || '';
    document.getElementById('contactModal').hidden = false;
  });
});

document.getElementById('contactForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    await setDoc(doc(db, 'portfolio', 'about'), {
      email:    document.getElementById('editContactEmail').value.trim(),
      github:   document.getElementById('editContactGithub').value.trim(),
      linkedin: document.getElementById('editContactLinkedin').value.trim(),
    }, { merge: true });
    document.getElementById('contactModal').hidden = true;
    toast('Contact updated');
  } catch (err) { toast('Error: ' + err.message, 'error'); }
});

// ═══════════════════════════════════════════════════════════════════════════════
//  INLINE EDIT — SKILLS
// ═══════════════════════════════════════════════════════════════════════════════
// Add skill button
document.querySelector('[data-add="skill"]').addEventListener('click', () => {
  requireAdmin(() => {
    editingSkillId = null;
    document.getElementById('skillModalTitle').innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px;"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg> Add Skill';
    document.getElementById('editSkillName').value = '';
    document.getElementById('editSkillLevel').value = 80;
    document.getElementById('editSkillLevelVal').textContent = '80%';
    document.getElementById('skillModal').hidden = false;
  });
});

function openEditSkill(id) {
  const s = skillsCache[id];
  if (!s) return;
  editingSkillId = id;
  document.getElementById('skillModalTitle').innerHTML =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px;"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg> Edit Skill';
  document.getElementById('editSkillName').value = s.name;
  document.getElementById('editSkillLevel').value = s.level;
  document.getElementById('editSkillLevelVal').textContent = s.level + '%';
  document.getElementById('skillModal').hidden = false;
}

// Range slider
document.getElementById('editSkillLevel').addEventListener('input', e => {
  document.getElementById('editSkillLevelVal').textContent = e.target.value + '%';
});

// Save skill
document.getElementById('skillForm').addEventListener('submit', async e => {
  e.preventDefault();
  const data = {
    name:  document.getElementById('editSkillName').value.trim(),
    level: parseInt(document.getElementById('editSkillLevel').value),
    order: editingSkillId ? (skillsCache[editingSkillId]?.order ?? Date.now()) : Date.now(),
  };
  try {
    if (editingSkillId) {
      await updateDoc(doc(db, 'skills', editingSkillId), data);
      toast('Skill updated');
    } else {
      await addDoc(collection(db, 'skills'), data);
      toast('Skill added');
    }
    document.getElementById('skillModal').hidden = true;
  } catch (err) { toast('Error: ' + err.message, 'error'); }
});

async function deleteSkill(id) {
  const s = skillsCache[id];
  if (!s || !confirm(`Delete skill "${s.name}"?`)) return;
  try {
    await deleteDoc(doc(db, 'skills', id));
    toast('Skill deleted');
  } catch (err) { toast('Error: ' + err.message, 'error'); }
}

// ═══════════════════════════════════════════════════════════════════════════════
//  INLINE EDIT — PROJECTS
// ═══════════════════════════════════════════════════════════════════════════════
document.querySelector('[data-trigger="project"]')?.addEventListener('click', () => {
  requireAdmin(() => {
    editingProjectId = null;
    document.getElementById('projectModalTitle').innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg> Add New Project';
    document.getElementById('editProjTitle').value = '';
    document.getElementById('editProjDesc').value = '';
    document.getElementById('editProjTech').value = '';
    document.getElementById('editProjLink').value = '';
    document.getElementById('projectModal').hidden = false;
  });
});

document.querySelector('[data-add="project"]')?.addEventListener('click', () => {
  requireAdmin(() => {
    editingProjectId = null;
    document.getElementById('projectModalTitle').innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg> Add Project';
    document.getElementById('editProjTitle').value = '';
    document.getElementById('editProjDesc').value = '';
    document.getElementById('editProjTech').value = '';
    document.getElementById('editProjLink').value = '';
    document.getElementById('projectModal').hidden = false;
  });
});

function openEditProject(id) {
  const p = projectsCache[id];
  if (!p) return;
  editingProjectId = id;
  document.getElementById('projectModalTitle').innerHTML =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-3px;margin-right:6px;"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg> Edit Project';
  document.getElementById('editProjTitle').value = p.title || '';
  document.getElementById('editProjDesc').value = p.description || '';
  document.getElementById('editProjTech').value = (p.tech || []).join(', ');
  document.getElementById('editProjLink').value = p.link || '';
  document.getElementById('projectModal').hidden = false;
}

document.getElementById('projectForm').addEventListener('submit', async e => {
  e.preventDefault();
  const techRaw = document.getElementById('editProjTech').value;
  const data = {
    title:       document.getElementById('editProjTitle').value.trim(),
    description: document.getElementById('editProjDesc').value.trim(),
    tech:        techRaw.split(',').map(t => t.trim()).filter(Boolean),
    link:        document.getElementById('editProjLink').value.trim(),
    order:       editingProjectId ? (projectsCache[editingProjectId]?.order ?? Date.now()) : Date.now(),
  };
  try {
    if (editingProjectId) {
      if (editingProjectId.startsWith('default_proj_')) {
        // Migrate defaults to firestore, updating this specific one
        const currentProjects = Object.values(projectsCache);
        for (const item of currentProjects) {
          if (item.id === editingProjectId) {
            await addDoc(collection(db, 'projects'), data);
          } else if (item.id.startsWith('default_proj_')) {
            const { id: dummyId, ...itemData } = item;
            await addDoc(collection(db, 'projects'), itemData);
          }
        }
      } else {
        await updateDoc(doc(db, 'projects', editingProjectId), data);
      }
      toast('Project updated');
    } else {
      await addDoc(collection(db, 'projects'), data);
      toast('Project added');
    }
    document.getElementById('projectModal').hidden = true;
  } catch (err) { toast('Error: ' + err.message, 'error'); }
});

async function deleteProject(id) {
  const p = projectsCache[id];
  if (!p || !confirm(`Delete project "${p.title}"?`)) return;
  try {
    if (id.startsWith('default_proj_')) {
      // If it's an initial default item, save all other default projects into Firestore so this one is removed
      const currentProjects = Object.values(projectsCache).filter(item => item.id !== id);
      for (const item of currentProjects) {
        if (item.id.startsWith('default_proj_')) {
          const { id: dummyId, ...data } = item;
          await addDoc(collection(db, 'projects'), data);
        }
      }
    } else {
      await deleteDoc(doc(db, 'projects', id));
    }
    toast('Project deleted');
  } catch (err) { toast('Error: ' + err.message, 'error'); }
}

// ── Project Carousel Scroll Arrows ───────────────────────────────────────────
document.getElementById('projScrollLeft')?.addEventListener('click', () => {
  const grid = document.getElementById('projectsGrid');
  if (grid) {
    const cardWidth = grid.querySelector('.project-card')?.offsetWidth || 340;
    grid.scrollBy({ left: -(cardWidth + 20), behavior: 'smooth' });
  }
});

document.getElementById('projScrollRight')?.addEventListener('click', () => {
  const grid = document.getElementById('projectsGrid');
  if (grid) {
    const cardWidth = grid.querySelector('.project-card')?.offsetWidth || 340;
    grid.scrollBy({ left: (cardWidth + 20), behavior: 'smooth' });
  }
});

// ── Hamburger Menu ────────────────────────────────────────────────────────────
document.querySelector('.hamburger')?.addEventListener('click', () => {
  const m = document.querySelector('.mobile-menu');
  if (m) m.style.display = m.style.display === 'flex' ? 'none' : 'flex';
});
document.querySelectorAll('.mobile-menu a').forEach(a => {
  a.addEventListener('click', () => {
    const m = document.querySelector('.mobile-menu');
    if (m) m.style.display = 'none';
  });
});
