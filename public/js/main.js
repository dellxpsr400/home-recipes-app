import { initSharedModals, toggleModal } from './ui.js';
import {
  setConfirmHandler,
  loadIdentityGreeting,
  loadAndDisplayTags,
  searchRecipes,
  navigateRecipe,
  showShoppingList,
  updateCheckedShoppingItems,
  clearCheckedShoppingItems,
  showMealHistory,
} from './recipes.js';

const debounce = (fn, wait) => {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
};

document.addEventListener('DOMContentLoaded', async () => {
  const { showConfirm } = initSharedModals();
  setConfirmHandler(showConfirm);

  await loadIdentityGreeting();

  const tagsWrapper = document.getElementById('tags-wrapper');
  const tagsArrow = document.getElementById('tags-arrow');
  const selectedTagDisplay = document.getElementById('selected-tag-display');
  const searchByNameInput = document.getElementById('search-by-name');
  const searchByIngredientsInput = document.getElementById('search-by-ingredients');
  const searchResultsContainer = document.getElementById('search-results');

  document.getElementById('toggle-tags-btn')?.addEventListener('click', () => {
    const hidden = tagsWrapper?.classList.toggle('hidden');
    if (tagsArrow) tagsArrow.style.transform = hidden ? 'rotate(0deg)' : 'rotate(180deg)';
    if (!hidden && selectedTagDisplay) selectedTagDisplay.textContent = '';
  });

  searchByNameInput?.addEventListener(
    'input',
    debounce(() => searchRecipes('nameOrId', searchByNameInput.value, searchResultsContainer), 350)
  );
  searchByIngredientsInput?.addEventListener(
    'input',
    debounce(
      () => searchRecipes('ingredients', searchByIngredientsInput.value, searchResultsContainer),
      350
    )
  );

  document.getElementById('clear-search-btn')?.addEventListener('click', () => {
    if (searchByNameInput) searchByNameInput.value = '';
    if (searchByIngredientsInput) searchByIngredientsInput.value = '';
    if (searchResultsContainer) {
      searchResultsContainer.innerHTML =
        '<div class="md:col-span-2 text-center py-20 bg-white rounded-3xl border-2 border-dashed border-slate-200"><p class="text-slate-400 font-medium">Discovery tools cleared.</p></div>';
    }
    if (selectedTagDisplay) selectedTagDisplay.textContent = '';
  });

  document.getElementById('browse-all-btn')?.addEventListener('click', () => {
    if (searchByNameInput) searchByNameInput.value = '';
    if (searchByIngredientsInput) searchByIngredientsInput.value = '';
    if (selectedTagDisplay) selectedTagDisplay.textContent = 'Browsing: All Recipes';
    tagsWrapper?.classList.add('hidden');
    if (tagsArrow) tagsArrow.style.transform = 'rotate(0deg)';
    searchRecipes('nameOrId', '', searchResultsContainer, true);
  });

  document.getElementById('shopping-list-button')?.addEventListener('click', showShoppingList);
  document.getElementById('update-checked-btn')?.addEventListener('click', updateCheckedShoppingItems);
  document.getElementById('clear-checked-items-btn')?.addEventListener('click', clearCheckedShoppingItems);
  document.getElementById('meal-log-button')?.addEventListener('click', showMealHistory);

  document.getElementById('print-recipe-btn')?.addEventListener('click', () => {
    const container = document.getElementById('printable-recipe');
    if (!container) return;
    const title = document.getElementById('recipe-modal-title')?.textContent || '';
    const content = document.getElementById('recipe-modal-content')?.innerHTML || '';
    container.innerHTML = `<div style="font-family: sans-serif; padding: 40px; line-height: 1.6;"><h1>${title}</h1>${content}</div>`;
    window.print();
  });

  ['prev-recipe-btn', 'mobile-prev-btn', 'header-prev-btn'].forEach((id) =>
    document.getElementById(id)?.addEventListener('click', () => navigateRecipe(-1))
  );
  ['next-recipe-btn', 'mobile-next-btn', 'header-next-btn'].forEach((id) =>
    document.getElementById(id)?.addEventListener('click', () => navigateRecipe(1))
  );

  const recipeModal = document.getElementById('recipe-modal');
  document.addEventListener('keydown', (e) => {
    if (!recipeModal || recipeModal.classList.contains('opacity-0')) return;
    if (e.key === 'ArrowLeft') navigateRecipe(-1);
    if (e.key === 'ArrowRight') navigateRecipe(1);
    if (e.key === 'Escape') toggleModal(recipeModal, false);
  });

  await loadAndDisplayTags();

  fetch('/api/build-info')
    .then((r) => r.json())
    .then((d) => {
      const el = document.getElementById('build-timestamp');
      if (el) el.textContent = `System Live: ${new Date(d.timestamp).toLocaleString('en-GB')}`;
    })
    .catch(() => {
      const el = document.getElementById('build-timestamp');
      if (el) el.textContent = 'System Status: Active';
    });
});
