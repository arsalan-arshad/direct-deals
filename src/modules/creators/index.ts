export {
  HANDLE_PATTERN,
  RESERVED_HANDLES,
  isReservedHandle,
  normaliseHandle,
  validateHandle,
  type HandleValidationError,
  type HandleValidationResult,
  type ReservedHandle,
} from './handles';

export {
  canChangeCreatorVisibility,
  canEditCreatorPage,
  type EditCapability,
} from './edit-permissions';

export {
  findStaleStats,
  hasStaleStats,
  oldestStaleStatDate,
  type StatForStaleCheck,
  type StaleStat,
} from './stale-stats';

export {
  PLATFORM_VALUES,
  platformSchema,
  packageDisplayModeSchema,
  pageVisibilitySchema,
  optionalUrlOrPathSchema,
  creatorProfilePatchSchema,
  creatorStatInputSchema,
  creatorStatsPutSchema,
  pastBrandInputSchema,
  pastBrandsPutSchema,
  packageCreateSchema,
  packagePatchSchema,
  noGoPutSchema,
  creatorVisibilityPatchSchema,
  type CreatorProfilePatch,
  type CreatorStatsPut,
  type PastBrandsPut,
  type PackageCreateInput,
  type PackagePatchInput,
  type NoGoPut,
  type CreatorVisibilityPatch,
} from './editor-schema';

export {
  getCreatorEditor,
  loadAgencyCanEditForUser,
  type CreatorEditorData,
  type GetEditorResult,
} from './get-editor';

export {
  updateCreatorProfile,
  replaceCreatorStats,
  replacePastBrands,
  createPackage,
  patchPackage,
  deletePackage,
  replaceNoGo,
  updateCreatorVisibility,
  type MutationResult,
} from './update-editor';

export {
  listEditableCreators,
  type EditableCreator,
} from './list-editable';

export {
  PHOTO_UPLOAD_CONTENT_TYPES,
  PHOTO_UPLOAD_MAX_BYTES,
  buildPhotoObjectKey,
  createCreatorPhotoUploadUrl,
  isR2Configured,
  photoUploadRequestSchema,
  publicUrlForKey,
  type CreatePhotoUploadResult,
  type PhotoUploadContentType,
  type R2Config,
} from './photo-upload';

export {
  PUBLIC_PAGE_VISIBILITIES,
  buildDemoCreatorPageView,
  buildPublicCreatorPageView,
  formatDisplayDate,
  formatFollowerDisplay,
  formatPackagePriceLabel,
  isPublicPageVisibility,
  isPubliclyRoutableVisibility,
  mapCreatorPageView,
  pickStatsLastUpdatedAt,
  platformLabel,
  sortPlatforms,
  type CreatorPageViewVisibility,
  type PackageDisplayMode,
  type PlatformId,
  type PublicCreatorPageSource,
  type PublicCreatorPageView,
  type PublicManagedByView,
  type PublicPackageView,
  type PublicPageVisibility,
  type PublicPastBrandView,
  type PublicStatView,
} from './public-page';

export {
  getPublicCreatorPageByHandle,
  type CreatorsDb,
  type GetPublicCreatorPageResult,
} from './get-public-page';

export {
  loadCreatorPageSourceByHandle,
  type CreatorPageSourceRow,
  type LoadCreatorPageSourceResult,
} from './load-page-source';

export {
  decidePublicRouting,
  type PublicRoutingDecision,
} from './public-routing';

export {
  getPublicCreatorRouteGate,
  isPublicCreatorHandle,
  type PublicCreatorRouteGate,
} from './public-visibility';
