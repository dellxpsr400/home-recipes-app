import { apiFetch, ApiError } from './api.js';
import { showToast, toggleModal, setLoader } from './ui.js';

const state = {
  currentUserEmail: null,
  currentRecipeId: null,
  currentResultSet: [],
  showConfirm: null,
};

export function setConfirmHandler(fn) {
  state.showConfirm = fn;
}

export async function loadIdentityGreeting() {
  const userGreeting = document.getElementById('user-greeting');
  if (!userGreeting) return;
  try {
    const res = await fetch('/cdn-cgi/access/get-identity');
    if (!res.ok) {
      userGreeting.textContent = 'Welcome back!';
      return;
    }
    const identity = await res.json();
    state.currentUserEmail = identity.email || null;
    const nameMap = {
      'nicolasj.oliver@gmail.com': 'Nick',
      'rachelcasey246@gmail.com': 'Rach',
      'rosieoliver168@gmail.com': 'Rosie',
    };
    const label = state.currentUserEmail
      ? nameMap[state.currentUserEmail] || state.currentUserEmail.split('@')[0]
      : 'cook';
    userGreeting.textContent = `Hello, ${label}`;
  } catch {
    userGreeting.textContent = 'Family Cookbook';
  }
}

export async function loadAndDisplayTags() {
  const tagsContainer = document.getElementById('tags-container');
  const tagsWrapper = document.getElementById('tags-wrapper');
  const tagsArrow = document.getElementById('tags-arrow');
  const selectedTagDisplay = document.getElementById('selected-tag-display');
  const searchResultsContainer = document.getElementById('search-results');
  if (!tagsContainer || !searchResultsContainer) return;

  try {
    const tags = await apiFetch('/api/tags');
    tagsContainer.innerHTML = '';
    tags.sort().forEach((tag) => {
      const button = document.createElement('button');
      button.textContent = tag;
      button.className =
        'bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 text-slate-600 font-bold py-1.5 px-3.5 rounded-lg text-xs transition-all border border-transparent hover:border-indigo-100';
      button.addEventListener('click', () => {
        searchRecipes('tag', tag, searchResultsContainer);
        tagsWrapper?.classList.add('hidden');
        if (tagsArrow) tagsArrow.style.transform = 'rotate(0deg)';
        if (selectedTagDisplay) selectedTagDisplay.textContent = `Filtering by: ${tag}`;
      });
      tagsContainer.appendChild(button);
    });
  } catch (e) {
    console.error('Tags fetch failed', e);
  }
}

export async function searchRecipes(type, query, container, fetchAll = false) {
  if (!container) return;
  if (!fetchAll && (!query || query.trim().length === 0)) {
    if (container.id === 'search-results') container.innerHTML = '';
    return;
  }

  setLoader(true);
  let endpoint = '';
  if (fetchAll) {
    endpoint = '/api/recipes';
  } else if (type === 'nameOrId') {
    endpoint = `/api/recipes/search?q=${encodeURIComponent(query)}`;
  } else if (type === 'ingredients') {
    endpoint = `/api/recipes/ingredients?q=${encodeURIComponent(query)}`;
  } else if (type === 'tag') {
    endpoint = `/api/recipes/tags?q=${encodeURIComponent(query)}`;
  }

  try {
    const recipes = await apiFetch(endpoint);
    if (container.id === 'search-results') {
      state.currentResultSet = recipes.map((r) => r.id);
    }

    container.innerHTML =
      recipes.length === 0
        ? '<div class="md:col-span-2 bg-amber-50 p-6 rounded-2xl border border-amber-100 text-amber-800 font-medium text-center">No recipes found.</div>'
        : '';

    recipes.forEach((recipe) => {
      const card = document.createElement('div');
      card.className =
        'bg-white p-6 rounded-2xl shadow-sm border border-slate-100 cursor-pointer card-shadow transition-all group';
      card.dataset.recipeId = recipe.id;
      card.dataset.recipeName = recipe.name;

      let tagsHtml = '';
      if (recipe.tags) {
        tagsHtml =
          '<div class="flex flex-wrap gap-1 mt-3">' +
          recipe.tags
            .split(',')
            .slice(0, 3)
            .map(
              (t) =>
                `<span class="text-[9px] font-black uppercase tracking-tighter px-1.5 py-0.5 bg-slate-50 text-slate-400 rounded-md">${t.trim()}</span>`
            )
            .join('') +
          '</div>';
      }

      card.innerHTML = `
        <div class="flex justify-between items-start">
          <span class="text-[10px] font-black text-indigo-500 uppercase tracking-widest">Recipe #${recipe.id}</span>
          <div class="bg-indigo-50 text-indigo-600 rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
          </div>
        </div>
        <h3 class="font-bold text-lg text-slate-900 mt-2 leading-tight">${recipe.name}</h3>
        ${tagsHtml}
      `;
      card.addEventListener('click', () => showRecipeDetails(recipe.id));
      container.appendChild(card);
    });
  } catch (error) {
    console.error('Fetch error:', error);
    const msg =
      error instanceof ApiError && error.status === 401
        ? 'Session expired (401). Reload to re-authenticate with Access.'
        : 'Failed to load recipes. Check console.';
    container.innerHTML = `<div class="md:col-span-2 bg-red-50 p-6 rounded-2xl border border-red-100 text-red-800 font-medium text-center">${msg}</div>`;
  } finally {
    setLoader(false);
  }
}

export function navigateRecipe(direction) {
  if (state.currentResultSet.length === 0) return;
  const currentIndex = state.currentResultSet.indexOf(Number(state.currentRecipeId));
  const nextIndex = currentIndex + direction;
  if (nextIndex >= 0 && nextIndex < state.currentResultSet.length) {
    showRecipeDetails(state.currentResultSet[nextIndex]);
  }
}

export async function showRecipeDetails(recipeId, prefetchedRecipe = null) {
  state.currentRecipeId = recipeId;
  const recipeModal = document.getElementById('recipe-modal');
  const recipeModalTitle = document.getElementById('recipe-modal-title');
  const recipeModalContent = document.getElementById('recipe-modal-content');

  let recipe = prefetchedRecipe;
  if (!recipe) {
    try {
      recipe = await apiFetch(`/api/recipes/${recipeId}`);
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Recipe missing or inaccessible.', 'error');
      return;
    }
  }

  recipeModalTitle.textContent = `${recipe.name} (${recipe.id})`;

  const idx = state.currentResultSet.indexOf(Number(recipeId));
  const total = state.currentResultSet.length;
  if (idx !== -1 && total > 1) {
    const label = `Item ${idx + 1} of ${total}`;
    document.getElementById('modal-counter').textContent = label;
    document.getElementById('mobile-counter-display').textContent = `${idx + 1} / ${total}`;
    document.getElementById('header-nav-group').classList.remove('hidden');
    document.getElementById('header-prev-btn').disabled = idx === 0;
    document.getElementById('header-next-btn').disabled = idx === total - 1;
    document.getElementById('prev-recipe-btn').style.display = idx === 0 ? 'none' : 'flex';
    document.getElementById('next-recipe-btn').style.display = idx === total - 1 ? 'none' : 'flex';
    document.getElementById('mobile-prev-btn').disabled = idx === 0;
    document.getElementById('mobile-next-btn').disabled = idx === total - 1;
  } else {
    document.getElementById('modal-counter').textContent = `Recipe #${recipe.id}`;
    document.getElementById('header-nav-group').classList.add('hidden');
    document.getElementById('prev-recipe-btn').style.display = 'none';
    document.getElementById('next-recipe-btn').style.display = 'none';
  }

  const servesHtml = recipe.serves
    ? `<div class="inline-flex items-center gap-2 bg-slate-100 px-3 py-1 rounded-full text-xs font-bold text-slate-500 mb-6 uppercase tracking-wider">Serves ${recipe.serves}</div>`
    : '';

  let ingredientsHtml =
    '<div class="mb-10"><h4 class="text-sm font-black text-slate-400 uppercase tracking-[0.2em] mb-4">Ingredients</h4>';
  try {
    const ingredientsData = JSON.parse(recipe.ingredients);
    ingredientsData.forEach((section) => {
      if (section.section_title) {
        ingredientsHtml += `<h5 class="text-xs font-black mt-6 mb-3 text-indigo-500 uppercase tracking-widest flex items-center gap-2"><span class="h-px bg-indigo-100 flex-grow"></span>${section.section_title}<span class="h-px bg-indigo-100 flex-grow"></span></h5>`;
      }
      const itemsHtml = section.items
        .map((ing) => {
          const fullText = `${ing.quantity || ''} ${ing.unit || ''} ${ing.name} ${ing.notes || ''}`.trim();
          return `
            <label class="ingredient-item flex items-center p-2 group cursor-pointer">
              <input type="checkbox" class="mr-4 h-5 w-5 rounded-lg ingredient-checkbox border-slate-300 text-indigo-600 focus:ring-indigo-500 transition-all"
                data-name="${ing.name}" data-quantity="${ing.quantity || ''}" data-unit="${ing.unit || ''}">
              <span class="text-slate-700 font-medium group-hover:text-slate-900 transition-colors">${fullText}</span>
            </label>`;
        })
        .join('');
      ingredientsHtml += `<div class="grid grid-cols-1 md:grid-cols-2 gap-1">${itemsHtml}</div>`;
    });
    ingredientsHtml += '</div>';
  } catch {
    ingredientsHtml = `<div class="bg-red-50 p-4 rounded-xl text-red-800 text-sm mb-6">${recipe.ingredients}</div>`;
  }

  let instructionsHtml =
    '<div class="mb-10"><h4 class="text-sm font-black text-slate-400 uppercase tracking-[0.2em] mb-6">Preparation</h4>';
  try {
    const instructionsData = JSON.parse(recipe.instructions);
    const itemsHtml = instructionsData
      .map(
        (step, i) => `
          <div class="flex gap-4 mb-6 group">
            <span class="flex-shrink-0 w-8 h-8 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center font-black text-xs group-hover:bg-indigo-600 group-hover:text-white transition-all">${i + 1}</span>
            <p class="text-slate-700 leading-relaxed pt-1">${step}</p>
          </div>`
      )
      .join('');
    instructionsHtml += `<div class="space-y-2">${itemsHtml}</div></div>`;
  } catch {
    instructionsHtml = `<p class="whitespace-pre-wrap text-slate-600">${recipe.instructions}</p></div>`;
  }

  const ratingsSectionHtml = `<div class="bg-indigo-50/50 p-6 rounded-3xl mt-8 border border-indigo-100/50"><h4 class="text-sm font-black text-slate-900 uppercase tracking-widest mb-4">Your Private Review</h4><div class="star-rating mb-4"><input type="radio" id="5-stars" name="rating" value="5" /><label for="5-stars">★</label><input type="radio" id="4-stars" name="rating" value="4" /><label for="4-stars">★</label><input type="radio" id="3-stars" name="rating" value="3" /><label for="3-stars">★</label><input type="radio" id="2-stars" name="rating" value="2" /><label for="2-stars">★</label><input type="radio" id="1-star" name="rating" value="1" /><label for="1-star">★</label></div><textarea id="recipe-notes" class="w-full p-4 border border-slate-200 rounded-2xl bg-white focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-sm shadow-sm" rows="3" placeholder="Notes for next time..."></textarea><div class="text-right mt-3"><button id="save-rating-btn" data-recipe-id="${recipe.id}" class="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-6 rounded-xl shadow-sm transition-all active:scale-95">Save Update</button></div></div>`;
  const shareButtonHtml = state.currentUserEmail
    ? `<button id="share-recipe-btn" data-recipe-id="${recipe.id}" class="text-slate-400 hover:text-indigo-600 font-bold text-xs uppercase tracking-widest flex items-center gap-2">Share Link</button>`
    : '';

  const allHistoryRows = Array.isArray(recipe.history) ? recipe.history : [];
  const historyRows = allHistoryRows.slice(0, 3);

  recipeModalContent.innerHTML = `
    ${servesHtml}
    ${ingredientsHtml}
    <div class="flex flex-col sm:flex-row gap-4 justify-between items-center bg-slate-900 text-white p-5 rounded-3xl shadow-lg mb-10">
      <div>
        <p class="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Capture List</p>
        <p class="text-xs text-slate-300 leading-tight">Tick ingredients above to save to your list.</p>
      </div>
      <div class="flex items-center gap-6">
        ${shareButtonHtml}
        <button id="add-to-list-btn" data-recipe-name="${recipe.name}" class="bg-emerald-500 hover:bg-emerald-600 text-white font-black py-2.5 px-6 rounded-2xl shadow-sm transition-all active:scale-95 text-xs uppercase tracking-widest">Add to Shopping</button>
      </div>
    </div>
    ${instructionsHtml}
    <div class="border-t border-slate-100 pt-8 mt-4">
      <h4 class="text-sm font-black text-slate-400 uppercase tracking-widest mb-4">Meal History</h4>
      <div class="flex items-center gap-4 bg-white border border-slate-100 p-4 rounded-2xl mb-4 shadow-sm">
        <div>
          <p class="text-sm font-bold text-slate-900">Eaten ${recipe.log_count} times</p>
          <p class="text-[10px] text-slate-400 uppercase font-black">Logged to your history</p>
        </div>
      </div>
      <div class="flex items-center gap-2 flex-wrap">
        <input type="date" id="eaten-date" class="bg-slate-50 border border-slate-200 p-2 rounded-xl text-sm font-bold focus:ring-2 focus:ring-indigo-500 outline-none">
        <button id="log-meal-btn" data-recipe-id="${recipe.id}" class="bg-slate-900 text-white font-bold py-2 px-5 rounded-xl shadow-sm hover:bg-black transition-all text-xs uppercase tracking-widest">Log Meal</button>
      </div>
    </div>
    ${state.currentUserEmail ? ratingsSectionHtml : ''}
`;
  const mealHistoryHeading = Array.from(recipeModalContent.querySelectorAll('h4')).find(
    (el) => el.textContent && el.textContent.trim().toUpperCase() === 'MEAL HISTORY'
  );
  const mealHistoryCard = mealHistoryHeading ? mealHistoryHeading.parentElement : null;
  if (mealHistoryCard) {
    const existingWrap = mealHistoryCard.querySelector('.meal-history-dates-wrap');
    if (existingWrap) existingWrap.remove();

    const wrap = document.createElement('div');
    wrap.className = 'meal-history-dates-wrap mt-3 pt-3 border-t border-slate-100 flex flex-col gap-2 text-sm text-slate-600';

    const datesEl = document.createElement('ul');
    datesEl.className = 'recipe-history-list space-y-1';

    const formatDaysAgo = (dateStr) => {
      const parts = String(dateStr).split('-').map(Number);
      if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
      const entryUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
      const now = new Date();
      const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      const diffDays = Math.round((todayUtc - entryUtc) / 86400000);
      if (diffDays === 0) return 'today';
      if (diffDays === 1) return '1 day ago';
      if (diffDays > 1) return `${diffDays} days ago`;
      return diffDays === -1 ? 'in 1 day' : `in ${Math.abs(diffDays)} days`;
    };

    const renderDates = (rows) => {
      datesEl.innerHTML = '';
      if (!rows.length) {
        const li = document.createElement('li');
        li.className = 'text-slate-500';
        li.textContent = 'No logged meals for this recipe yet.';
        datesEl.appendChild(li);
        return;
      }
      for (const row of rows) {
        if (!row.eaten_date) continue;
        const li = document.createElement('li');
        const dateSpan = document.createElement('span');
        dateSpan.className = 'font-medium text-slate-700';
        dateSpan.textContent = row.eaten_date;
        li.appendChild(dateSpan);

        const rel = formatDaysAgo(row.eaten_date);
        if (rel) {
          const relSpan = document.createElement('span');
          relSpan.className = 'ml-2 text-xs text-slate-400';
          relSpan.textContent = `(${rel})`;
          li.appendChild(relSpan);
        }
        datesEl.appendChild(li);
      }
    };

    let expanded = false;
    renderDates(historyRows);
    wrap.appendChild(datesEl);

    if (allHistoryRows.length > 3) {
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = 'self-start text-xs font-bold text-indigo-600 hover:text-indigo-800';
      toggleBtn.textContent = `Show all (${allHistoryRows.length})`;
      toggleBtn.addEventListener('click', () => {
        expanded = !expanded;
        renderDates(expanded ? allHistoryRows : historyRows);
        toggleBtn.textContent = expanded ? 'Show last 3' : `Show all (${allHistoryRows.length})`;
      });
      wrap.appendChild(toggleBtn);
    }

    mealHistoryCard.appendChild(wrap);
  }

  // 3. Default any date input inside the modal to today's date (YYYY-MM-DD)
  const todayStr = new Date().toISOString().split('T')[0];
  const dateInput = recipeModal.querySelector('input[type="date"]');
  if (dateInput && !dateInput.value) {
    dateInput.value = todayStr;
  }


  if (state.currentUserEmail && recipe.user_rating) {
    const starInput = document.querySelector(`.star-rating input[value="${recipe.user_rating}"]`);
    if (starInput) starInput.checked = true;
  }
  if (state.currentUserEmail && recipe.user_notes) {
    document.getElementById('recipe-notes').value = recipe.user_notes;
  }

  toggleModal(recipeModal, true);
  document.querySelector('.modal-scroll-area').scrollTop = 0;

  document.getElementById('add-to-list-btn').addEventListener('click', handleAddToList);
  document.getElementById('log-meal-btn').addEventListener('click', handleLogMeal);
  if (state.currentUserEmail) {
    document.getElementById('save-rating-btn')?.addEventListener('click', handleSaveRating);
    document.getElementById('share-recipe-btn')?.addEventListener('click', handleShareRecipe);
  }
}

async function handleShareRecipe(e) {
  const recipeId = e.currentTarget.dataset.recipeId;
  try {
    const { token } = await apiFetch(`/api/recipes/${recipeId}/share`, { method: 'POST' });
    document.getElementById('share-link-input').value = `${window.location.origin}/share/${token}`;
    toggleModal(document.getElementById('share-modal'), true);
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Creation of share link failed.', 'error');
  }
}

async function handleSaveRating(e) {
  const recipeId = e.currentTarget.dataset.recipeId;
  const ratingInput = document.querySelector('.star-rating input:checked');
  if (!ratingInput) {
    showToast('Please select a star rating.', 'error');
    return;
  }
  const notes = document.getElementById('recipe-notes').value;
  try {
    await apiFetch('/api/ratings', {
      method: 'POST',
      body: JSON.stringify({ recipe_id: recipeId, rating: Number(ratingInput.value), notes }),
    });
    showToast('Review captured successfully!', 'success');
    toggleModal(document.getElementById('recipe-modal'), false);
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not save rating.', 'error');
  }
}

async function handleAddToList(e) {
  const recipeName = e.currentTarget.dataset.recipeName;
  const selected = Array.from(document.querySelectorAll('.ingredient-checkbox:checked'));
  if (selected.length === 0) {
    showToast('Select items using the checkboxes.', 'error');
    return;
  }
  const items = selected.map((cb) => ({
    name: cb.dataset.name,
    quantity: cb.dataset.quantity,
    unit: cb.dataset.unit,
  }));
  try {
    await apiFetch('/api/shopping-list', {
      method: 'POST',
      body: JSON.stringify({ items, recipe_name: recipeName }),
    });
    showToast(`Added ${items.length} items to list.`, 'success');
    toggleModal(document.getElementById('recipe-modal'), false);
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not update list.', 'error');
  }
}

async function handleLogMeal(e) {
  const recipeId = e.currentTarget.dataset.recipeId;
  const eatenDate = document.getElementById('eaten-date').value;
  if (!eatenDate) {
    showToast('Date selection required.', 'error');
    return;
  }
  try {
    await apiFetch('/api/meal-log', {
      method: 'POST',
      body: JSON.stringify({ recipe_id: recipeId, eaten_date: eatenDate, notes: '' }),
    });
    showToast('Meal history updated!', 'success');
    const id = Number(recipeId);
    const updated = await apiFetch(`/api/recipes/${id}`);
    await showRecipeDetails(id, updated);
    try {
      if (updated && typeof updated.log_count !== 'undefined') {
        const selectors = [
          `li[data-recipe-id="${id}"]`,
          `.recipe-card[data-recipe-id="${id}"]`,
          `[data-recipe-id="${id}"]:not(#log-meal-btn):not(#save-rating-btn):not(#share-recipe-btn)`,
        ];
        const card = selectors.map((sel) => document.querySelector(sel)).find(Boolean);
        const countEl = card?.querySelector('[data-log-count], .recipe-log-count');
        if (countEl) {
          countEl.textContent = countEl.dataset.logCountFormat === 'number'
            ? String(updated.log_count)
            : `Eaten ${updated.log_count} times`;
        }
      }
    } catch {
      // Non-blocking background card sync
    }
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not log meal.', 'error');
  }
}

export async function showShoppingList() {
  try {
    const items = await apiFetch('/api/shopping-list');
    const container = document.getElementById('shopping-list-content');
    container.innerHTML =
      items.length === 0
        ? '<div class="text-center py-10"><p class="text-slate-400 font-bold">List is empty.</p></div>'
        : '';
    const grouped = items.reduce((acc, i) => {
      (acc[i.recipe_name] = acc[i.recipe_name] || []).push(i);
      return acc;
    }, {});
    for (const name in grouped) {
      const section = document.createElement('div');
      section.className = 'mb-8';
      const itemsHtml = grouped[name]
        .map(
          (item) => `
            <label class="flex items-center gap-3 p-2 hover:bg-slate-50 rounded-xl cursor-pointer transition-all group">
              <input type="checkbox" data-id="${item.id}" class="h-5 w-5 rounded-lg border-slate-300 text-emerald-600 shopping-item-checkbox" ${item.is_checked ? 'checked' : ''}>
              <span class="${item.is_checked ? 'checked-item' : 'text-slate-700 font-medium'} text-sm">${item.quantity || ''} ${item.unit || ''} ${item.ingredient_name}</span>
            </label>`
        )
        .join('');
      section.innerHTML = `<h4 class="text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 pl-2">${name}</h4><div class="space-y-0.5">${itemsHtml}</div>`;
      container.appendChild(section);
    }
    toggleModal(document.getElementById('shopping-list-modal'), true);
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Failed to load shopping list.', 'error');
  }
}

export async function updateCheckedShoppingItems() {
  const updates = Array.from(document.querySelectorAll('.shopping-item-checkbox')).map((cb) => ({
    id: cb.dataset.id,
    is_checked: cb.checked,
  }));
  await apiFetch('/api/shopping-list/update', {
    method: 'PUT',
    body: JSON.stringify({ updates }),
  });
  showToast('List updated.', 'success');
  await showShoppingList();
}

export function clearCheckedShoppingItems() {
  if (!state.showConfirm) return;
  state.showConfirm('Remove ticked items from the list?', async () => {
    await apiFetch('/api/shopping-list/clear', { method: 'DELETE' });
    await showShoppingList();
    showToast('List cleared.', 'success');
  });
}

export async function showMealHistory() {
  try {
    const logs = await apiFetch('/api/meal-log');
    const container = document.getElementById('meal-log-content');
    container.innerHTML = '';
    if (logs.length === 0) {
      container.innerHTML = '<p class="text-center text-slate-400 py-10 font-bold">No meal logs recorded.</p>';
    }
    const grouped = logs.reduce((acc, log) => {
      (acc[log.eaten_date] = acc[log.eaten_date] || []).push(log);
      return acc;
    }, {});
    for (const d in grouped) {
      const dayBox = document.createElement('div');
      dayBox.className = 'bg-slate-50 p-6 rounded-3xl border border-slate-100';
      const dateObj = new Date(`${d}T00:00:00`);
      const html = grouped[d].map((l) => `<li class="font-bold text-slate-800">${l.recipe_name}</li>`).join('');
      dayBox.innerHTML = `
        <p class="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-500 mb-2">
          ${dateObj.toLocaleDateString('en-GB', { weekday: 'long' })}
        </p>
        <h4 class="text-lg font-black text-slate-900 mb-4">${dateObj.toLocaleDateString('en-GB', { year: 'numeric', month: 'long', day: 'numeric' })}</h4>
        <ul class="list-disc list-inside space-y-1">${html}</ul>`;
      container.appendChild(dayBox);
    }
    toggleModal(document.getElementById('meal-log-modal'), true);
  } catch (err) {
    const msg =
      err instanceof ApiError && err.status === 401
        ? 'Please sign in to view history (401).'
        : 'Could not load meal history.';
    showToast(msg, 'error');
  }
}
