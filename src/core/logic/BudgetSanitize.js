/* Normalize generated and imported budgets without mutating the input. */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) module.exports = factory();
    else root.mBTBudgetSanitize = factory();
}(typeof window !== 'undefined' ? window : this, function () {
    function sanitizeNode(node, options, documentField) {
        if (typeof node === 'string') {
            return documentField === 'editorData' ? node : node.replace(/<[^>]*>/g, '').substring(0, 500);
        }
        if (Array.isArray(node)) {
            if (options.filteredItemIndexes) {
                return node.map(function (item) { return sanitizeNode(item, options, documentField); });
            }
            var items = [];
            for (var i = 0; i < node.length; i++) items.push(sanitizeNode(node[i], options, documentField));
            return items;
        }
        if (node && typeof node === 'object') {
            var copy = {};
            Object.keys(node).forEach(function (key) {
                var field = documentField;
                // The tool import has to round-trip the editor's serialized document.
                if (documentField === 'savedDocs' && key === 'editorData') field = 'editorData';
                else if (!documentField && options.preserveSavedDocs && key === 'savedDocs') field = 'savedDocs';
                copy[key] = sanitizeNode(node[key], options, field);
            });
            return copy;
        }
        return node;
    }

    function percentage(value, fallback) {
        if (value == null) return fallback;
        var n = Number(value);
        return isFinite(n) ? Math.min(100, Math.max(0, n)) : fallback;
    }

    function sanitizeImportedBudget(raw, options) {
        options = options || {};
        var budget = sanitizeNode(raw, options);
        if (!budget || !budget.projectName || !budget.sections || typeof budget.sections !== 'object') return budget;
        Object.keys(budget.sections).forEach(function (name) {
            var section = budget.sections[name];
            if (!section.id) section.id = name.toLowerCase().replace(/\s+/g, '_').substring(0, 20);
            if (section.isOpen === undefined) section.isOpen = true;
            if (!Array.isArray(section.items)) { section.items = []; return; }

            var items = [];
            section.items.forEach(function (item, index) {
                if (!item || typeof item.description !== 'string') return;
                var idIndex = options.filteredItemIndexes ? items.length : index;
                item.id = item.id || ('item_' + idIndex + '_' + Math.random().toString(36).substr(2, 4));
                item.quantity = Number(item.quantity) || 1;
                item.rate = Number(item.rate) || 0;
                item.multiplier = Number(item.multiplier) || 1;
                item.actual = Number(item.actual) || 0;
                item.unit = item.unit || 'Flat';
                item.rateType = item.rateType || 'negotiable';
                item.crew = item.crew || {};
                items.push(item);
            });
            section.items = items;
        });
        budget.company = budget.company || '';
        budget.startDate = budget.startDate || new Date().toISOString().split('T')[0];
        budget.contingencyPercentage = percentage(budget.contingencyPercentage, 10);
        budget.salesTaxPercentage = percentage(budget.salesTaxPercentage, 0);
        budget.discountPercentage = percentage(budget.discountPercentage, 0);
        return budget;
    }

    return { sanitizeImportedBudget: sanitizeImportedBudget };
}));
