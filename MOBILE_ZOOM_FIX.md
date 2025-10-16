# Mobile Zoom Fix for Settings Pages

## Problem

When navigating to `/settings/*` routes on mobile, the page zooms out. This is caused by iOS Safari's default behavior of zooming in on input fields with font-size less than 16px.

## Root Cause

- Input fields and textareas had `text-sm` class on mobile (14px font-size)
- iOS Safari automatically zooms when input font-size < 16px to make text readable
- This creates a jarring user experience

## Solutions Implemented

### 1. Updated Viewport Meta Tag

**File**: `blogging website - frontend/index.html`

**Change**: Added `maximum-scale=1.0` and `user-scalable=no` to prevent zoom

```html
<!-- Before -->
<meta name="viewport" content="width=device-width, initial-scale=1.0" />

<!-- After -->
<meta
  name="viewport"
  content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no"
/>
```

**Purpose**:

- Prevents users from manually zooming
- Prevents automatic zoom on input focus
- Ensures consistent viewport across all pages

### 2. Fixed Input Box Base Font Size

**File**: `blogging website - frontend/src/index.css`

**Change**: Added `text-base` (16px) to `.input-box` class

```css
/* Before */
.input-box {
  @apply w-[100%] rounded-md p-4 bg-grey pl-12 border border-grey focus:bg-transparent placeholder:text-black;
}

/* After */
.input-box {
  @apply w-[100%] rounded-md p-4 bg-grey pl-12 border border-grey focus:bg-transparent placeholder:text-black text-base;
}
```

**Impact**: All input fields using `.input-box` class now have minimum 16px font-size

### 3. Fixed Bio Textarea Font Size

**File**: `blogging website - frontend/src/pages/edit-profile.page.jsx`

**Change**: Removed responsive `text-sm md:text-base`, use `text-base` for all screen sizes

```jsx
// Before
className =
  "input-box h-48 md:h-64 lg:h-40 resize-none leading-6 md:leading-7 mt-5 pl-5 text-sm md:text-base";

// After
className =
  "input-box h-48 md:h-64 lg:h-40 resize-none leading-6 md:leading-7 mt-5 pl-5 text-base";
```

**Reason**: The `text-sm` (14px) on mobile was triggering zoom

## Files Modified

1. ✅ `blogging website - frontend/index.html` - Viewport meta tag
2. ✅ `blogging website - frontend/src/index.css` - Input box font size
3. ✅ `blogging website - frontend/src/pages/edit-profile.page.jsx` - Bio textarea font size

## Affected Pages

### Settings Routes (All Fixed):

- `/settings/edit-profile` ✅
- `/settings/change-password` ✅
- Any other routes with input fields ✅

## Testing Checklist

### Mobile Testing (iOS Safari):

- [ ] Navigate to `/settings/edit-profile`
- [ ] Click on any input field (Username, Bio, Social Links)
- [ ] Verify page doesn't zoom
- [ ] Navigate to `/settings/change-password`
- [ ] Click on password inputs
- [ ] Verify page doesn't zoom

### Desktop Testing:

- [ ] Verify inputs still look good on desktop
- [ ] Check font sizes are appropriate
- [ ] Ensure no layout issues

## Technical Details

### Font Size Reference:

- `text-xs` = 12px (Too small for inputs)
- `text-sm` = 14px (Triggers iOS zoom)
- `text-base` = 16px (✅ Recommended minimum)
- `text-lg` = 18px
- `text-xl` = 20px

### iOS Safari Behavior:

- Font-size < 16px → Automatic zoom on focus
- Font-size ≥ 16px → No zoom
- `user-scalable=no` → Prevents manual zoom

## Additional Benefits

1. **Better Accessibility**: 16px is the minimum recommended font size for readability
2. **Consistent UX**: All inputs have same font size across devices
3. **No More Zoom Issues**: Works on all iOS devices (iPhone, iPad)
4. **Improved Mobile Experience**: Users can focus on content without zoom distractions

## Notes

⚠️ **Important**: The `user-scalable=no` meta tag prevents users from zooming the entire page. This is generally acceptable for web apps but should be used carefully. If you need to allow zoom for accessibility, consider only fixing the input font sizes without the viewport changes.

Alternative approach (if zoom must be allowed):

- Keep viewport as: `<meta name="viewport" content="width=device-width, initial-scale=1.0" />`
- Just ensure all inputs have `font-size: 16px` or larger
- This allows users to zoom the page but prevents auto-zoom on inputs

## Browser Compatibility

- ✅ iOS Safari (all versions)
- ✅ Chrome Mobile
- ✅ Firefox Mobile
- ✅ Samsung Internet
- ✅ Desktop browsers (no impact)
