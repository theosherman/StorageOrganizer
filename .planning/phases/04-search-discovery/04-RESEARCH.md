# Phase 04: Search & Discovery - Research

**Researched:** 2026-01-25
**Domain:** Full-text search, filtering, and tagging with SQLite/D1 and Vue 3
**Confidence:** HIGH

## Summary

Phase 04 requires implementing search functionality across items, containers, and locations with tag management and multi-dimensional filtering. Research confirms that for small to medium databases, **SQLite's LIKE operator with proper indexing is simpler and sufficient** than FTS5, especially when combined with JSON array searching for tags.

The standard stack (Drizzle ORM + VueUse + Vuetify) already in the project provides all necessary tools. Key patterns include: using `ilike` (case-insensitive) with `or()` combinators for multi-field search, `json_each()` for tag filtering, debounced search with VueUse's `refDebounced`, and Vuetify's `v-text-field` with `v-select` for filter UI.

**Primary recommendation:** Build incremental filtering with LIKE operator first. Tags are already stored as JSON arrays, so leverage SQLite's `json_each()` for tag filtering. Use module-level reactive refs pattern (already established in codebase) for search state management.

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| drizzle-orm | 0.45.1 | Database queries | Already integrated, has `like`/`ilike` operators |
| SQLite (D1) | Latest | Database engine | Built-in JSON functions, LIKE indexing |
| VueUse | 14.1.0 | Composable utilities | Already installed, provides `refDebounced` |
| Vuetify 3 | 3.11.7 | UI components | Already integrated, has search/filter components |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| Zod | 4.3.6 | Schema validation | Validate search/filter query params |
| Hono | 4.11.5 | API routing | Add `/api/search` endpoint |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| LIKE operator | FTS5 full-text search | FTS5 adds complexity (virtual tables, sync triggers) with minimal benefit for small databases. Use LIKE first, upgrade only if performance requires it |
| json_each() | Separate tags table | Tag table with join is normalized but adds complexity. JSON array is simpler given tags are already stored this way |
| refDebounced | Custom debounce | VueUse is battle-tested and already installed |

**Installation:**
No new dependencies required. All functionality available in current stack.

## Architecture Patterns

### Recommended Project Structure
```
src/
├── backend/
│   ├── db/
│   │   └── queries.ts          # Add searchAll() method to TenantDB
│   └── routes/
│       └── search.ts            # New: GET /api/search endpoint
└── frontend/
    ├── composables/
    │   └── useSearch.ts         # New: search state + debounced fetch
    ├── components/
    │   └── SearchBar.vue        # New: search input + filter chips
    └── pages/
        └── SearchPage.vue       # New: results list with location breadcrumbs
```

### Pattern 1: Multi-Field Search with LIKE
**What:** Search across multiple text fields (item titles, descriptions, container names, location names) using `or()` combinator
**When to use:** Main search query (not tag filtering)
**Example:**
```typescript
// Source: Drizzle ORM docs - https://orm.drizzle.team/docs/operators
import { or, ilike, and, eq } from 'drizzle-orm'

async searchAll(query: string) {
  const pattern = `%${query}%`

  // Search items with nested container and location data
  return this.db
    .select({
      type: sql<'item'>`'item'`,
      id: items.id,
      title: items.title,
      description: items.description,
      tags: items.tags,
      containerName: containers.name,
      locationName: locations.name
    })
    .from(items)
    .leftJoin(containers, eq(items.containerId, containers.id))
    .leftJoin(locations, eq(containers.locationId, locations.id))
    .where(
      and(
        eq(items.userId, this.tenantId),
        or(
          ilike(items.title, pattern),
          ilike(items.description, pattern),
          ilike(containers.name, pattern),
          ilike(locations.name, pattern)
        )
      )
    )
    .all()
}
```

### Pattern 2: Tag Filtering with json_each()
**What:** Filter items where tags JSON array contains specific tag value
**When to use:** Tag-based filtering (TAG-06 requirement)
**Example:**
```typescript
// Source: SQLite JSON docs - https://www.sqlite.org/json1.html
import { sql } from 'drizzle-orm'

async searchByTag(tag: string) {
  return this.db
    .select()
    .from(items)
    .where(
      and(
        eq(items.userId, this.tenantId),
        sql`EXISTS (
          SELECT 1 FROM json_each(${items.tags})
          WHERE json_each.value = ${tag}
        )`
      )
    )
    .all()
}
```

### Pattern 3: Debounced Search State
**What:** Reactive search input with automatic debounced API calls
**When to use:** Search input to avoid excessive API requests
**Example:**
```typescript
// Source: VueUse docs - https://vueuse.org/shared/refdebounced/
import { ref, watch } from 'vue'
import { refDebounced } from '@vueuse/core'

const searchQuery = ref('')
const searchDebounced = refDebounced(searchQuery, 300)
const results = ref([])

watch(searchDebounced, async (query) => {
  if (query.length < 2) {
    results.value = []
    return
  }
  results.value = await api(`/api/search?q=${query}`)
})
```

### Pattern 4: Filter State Management
**What:** Module-level refs for filter state (matches existing pattern)
**When to use:** Location/container/tag filter dropdowns
**Example:**
```typescript
// Follows pattern from useLocations.ts, useItems.ts
const selectedLocationId = ref<string | null>(null)
const selectedContainerId = ref<string | null>(null)
const selectedTags = ref<string[]>([])

// Composable exposes reactive state
export function useSearch() {
  return {
    searchQuery,
    selectedLocationId,
    selectedContainerId,
    selectedTags,
    results,
    loading
  }
}
```

### Anti-Patterns to Avoid
- **Premature FTS5 optimization:** Don't implement FTS5 virtual tables unless LIKE performance proves inadequate. FTS5 requires maintaining synchronized virtual tables with triggers, adding significant complexity.
- **Client-side filtering:** Don't fetch all items and filter in Vue. Always filter server-side for multi-user scalability.
- **Separate tags table:** Don't normalize tags into junction table. Tags are already stored as JSON arrays (decided in Phase 02-01), leverage existing schema.
- **Non-debounced search:** Direct binding search input to API calls creates excessive requests. Always debounce.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Debouncing | Custom setTimeout/clearTimeout logic | `refDebounced` from VueUse | Edge cases (component unmount, rapid changes), already installed |
| Search input UI | Custom text field with clear button | Vuetify `v-text-field` with `clearable` prop | Accessibility, mobile support, theming consistency |
| Tag suggestions | Custom autocomplete dropdown | Vuetify `v-combobox` (already used in TagInput.vue) | Keyboard nav, chip display, existing pattern |
| Empty states | Conditional divs with text | Vuetify `v-empty-state` component | Consistent UX, built-in illustrations |

**Key insight:** SQLite's JSON functions and Drizzle's SQL template literals handle complex queries (json_each for tags). Don't try to abstract these into pure ORM methods—embrace `sql` tagged templates for advanced cases.

## Common Pitfalls

### Pitfall 1: Case-Sensitive LIKE in SQLite
**What goes wrong:** Using `like()` operator returns unexpected results—"Phone" doesn't match "phone"
**Why it happens:** SQLite's LIKE is case-sensitive for non-ASCII characters, and D1 inherits this behavior
**How to avoid:** Always use `ilike()` operator from Drizzle ORM for case-insensitive search
**Warning signs:** User searches "screwdriver" but misses items titled "Screwdriver"

### Pitfall 2: JSON Array Empty vs Null
**What goes wrong:** Tag filtering breaks on items with null tags field
**Why it happens:** Schema defines tags as `text('tags', { mode: 'json' }).$type<string[]>().default([])` but old data might be null
**How to avoid:** Ensure default `[]` is applied in schema, and queries check `WHERE tags IS NOT NULL AND EXISTS(...)`
**Warning signs:** TypeError in frontend when rendering tags, or SQL errors on json_each(null)

### Pitfall 3: Joining Without Tenant Filter on All Tables
**What goes wrong:** Search returns items from other users when joining containers/locations
**Why it happens:** Forgetting to add userId check on joined tables, only filtering on items.userId
**How to avoid:** Always use `and(eq(items.userId, this.tenantId), eq(containers.userId, this.tenantId))` when joining
**Warning signs:** Search returns more results than expected, privacy leak in multi-tenant environment

### Pitfall 4: Unbounded Search Results
**What goes wrong:** Search for "a" returns thousands of items, UI freezes
**Why it happens:** No LIMIT clause on search queries
**How to avoid:** Add `LIMIT 100` to search queries, show "X+ results" indicator if limit reached
**Warning signs:** Slow API responses on short queries, large JSON payloads

### Pitfall 5: Tag Filter UX Confusion
**What goes wrong:** Users select multiple tags expecting OR behavior, but query uses AND
**Why it happens:** Unclear whether "tag:Tools + tag:Garage" means "items with Tools OR Garage" vs "items with BOTH"
**How to avoid:** Default to OR for multiple tags (matches user mental model), document behavior in UI hint
**Warning signs:** User reports "no results" when selecting multiple tags that don't co-occur

## Code Examples

Verified patterns from official sources:

### Multi-Field OR Search (Drizzle ORM)
```typescript
// Source: https://orm.drizzle.team/docs/operators
import { or, ilike, and, eq } from 'drizzle-orm'

const results = await db
  .select()
  .from(items)
  .where(
    and(
      eq(items.userId, tenantId),
      or(
        ilike(items.title, `%${query}%`),
        ilike(items.description, `%${query}%`)
      )
    )
  )
  .all()
```

### Nested Select for Join Data (Drizzle ORM)
```typescript
// Source: https://orm.drizzle.team/docs/joins
const results = await db
  .select({
    id: items.id,
    title: items.title,
    container: {
      id: containers.id,
      name: containers.name
    },
    location: {
      id: locations.id,
      name: locations.name
    }
  })
  .from(items)
  .leftJoin(containers, eq(items.containerId, containers.id))
  .leftJoin(locations, eq(containers.locationId, locations.id))
  .where(eq(items.userId, tenantId))
  .all()
```

### Tag Search with json_each (SQLite)
```sql
-- Source: https://www.sqlite.org/json1.html
SELECT * FROM items
WHERE EXISTS (
  SELECT 1 FROM json_each(items.tags)
  WHERE json_each.value = 'tools'
)
```

### Debounced Search with VueUse
```typescript
// Source: https://vueuse.org/shared/refdebounced/
import { ref, computed } from 'vue'
import { refDebounced } from '@vueuse/core'

const searchInput = ref('')
const searchDebounced = refDebounced(searchInput, 300)

// Use searchDebounced in API calls
const results = computed(async () => {
  if (!searchDebounced.value) return []
  return await api(`/api/search?q=${searchDebounced.value}`)
})
```

### Vuetify Search UI Components
```vue
<!-- v-text-field for search input -->
<v-text-field
  v-model="searchQuery"
  label="Search items, containers, locations..."
  prepend-inner-icon="mdi-magnify"
  clearable
  variant="outlined"
  hide-details
/>

<!-- v-select for filters with chips -->
<v-select
  v-model="selectedTags"
  :items="availableTags"
  label="Filter by tags"
  multiple
  chips
  closable-chips
  variant="outlined"
/>
```

### Empty State Pattern
```vue
<!-- Vuetify empty state -->
<v-empty-state
  v-if="results.length === 0 && !loading"
  icon="mdi-magnify-close"
  headline="No results found"
  text="Try adjusting your search or filters"
>
  <template #actions>
    <v-btn @click="clearFilters">Clear all filters</v-btn>
  </template>
</v-empty-state>
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Separate debounce libraries | VueUse composables | 2021+ | One unified toolkit for common patterns |
| Manual LIKE string building | Drizzle `ilike()` operator | Drizzle 0.20+ | Type-safe, SQL-injection safe |
| Client-side tag filtering | SQLite json_each() | SQLite 3.38 (2022) | JSON improvements made this performant |
| Vuetify 2 v-autocomplete | Vuetify 3 v-autocomplete | Vuetify 3.0 (2022) | Composition API compatible, better a11y |

**Deprecated/outdated:**
- **FTS3/FTS4:** Replaced by FTS5. If implementing full-text search, use FTS5 only.
- **Lodash debounce:** Still works but VueUse's `refDebounced` is more Vue-native (integrates with reactivity system)

## Open Questions

1. **Should we implement FTS5 for future-proofing?**
   - What we know: D1 supports FTS5, research shows it's significantly faster for large datasets
   - What's unclear: At what database size does LIKE become too slow?
   - Recommendation: Start with LIKE (simpler), add FTS5 in future phase if performance metrics show >500ms search times. Document this decision in phase summary.

2. **How to handle tag suggestions/autocomplete?**
   - What we know: Tags are user-specific (TAG-04), stored as JSON arrays
   - What's unclear: Should we maintain a separate aggregated tags list per user, or scan all items?
   - Recommendation: For MVP, extract unique tags client-side from loaded items. Add dedicated tags endpoint if autocomplete performance suffers.

3. **What relevance scoring for search results?**
   - What we know: LIKE doesn't provide relevance scores (unlike FTS5's BM25)
   - What's unclear: Do users expect title matches to rank higher than description matches?
   - Recommendation: Return results in chronological order (most recent first). If users request relevance sorting, that's a signal to implement FTS5.

## Sources

### Primary (HIGH confidence)
- [Drizzle ORM Operators](https://orm.drizzle.team/docs/operators) - `ilike`, `or`, `and` usage
- [Drizzle ORM Joins](https://orm.drizzle.team/docs/joins) - Nested select syntax
- [SQLite JSON Functions](https://www.sqlite.org/json1.html) - json_each() documentation
- [Cloudflare D1 SQL Statements](https://developers.cloudflare.com/d1/sql-api/sql-statements/) - FTS5 support confirmation
- [VueUse refDebounced](https://vueuse.org/shared/refdebounced/) - Debounced ref pattern

### Secondary (MEDIUM confidence)
- [Vuetify Autocomplete Component](https://vuetifyjs.com/en/components/autocompletes/) - v-autocomplete usage (site unavailable, verified via WebSearch)
- [Empty State UX Best Practices](https://www.eleken.co/blog-posts/empty-state-ux) - Empty/no-results state design
- [NN/g Empty States](https://www.nngroup.com/articles/empty-state-interface-design/) - Three-part structure (what/why/what-next)

### Tertiary (LOW confidence)
- Community discussions on FTS5 performance - Suggests LIKE is sufficient for <10K rows, but no authoritative benchmark

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - All libraries already installed, official docs confirm features
- Architecture: HIGH - Patterns verified in Drizzle/SQLite official docs, matches existing codebase style
- Pitfalls: MEDIUM - Based on WebSearch and general SQLite knowledge, not phase-specific testing

**Research date:** 2026-01-25
**Valid until:** 30 days (stack is stable, no fast-moving dependencies)
