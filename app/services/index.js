import qs from 'qs'
import { searchMaterialSchema, searchPictogramSchema } from './schemas'
import callApi from './callApi'
import {
  login,
  categories, // for update: tag or keywords
  pictogramUpdate,
  pictogramDelete,
  categoriesAdd,
  categoriesRemove,
  signup,
  userUpdate,
  socialLogin,
  generateCatalog,
  generateCatalogs,
  uploadPictograms,
  API_ROOT,
  PRIVATE_API_ROOT,
} from './config'

const api = {
  AUTOCOMPLETE_REQUEST: ({ locale }) => callApi(`${API_ROOT}/keywords/${locale}`),
  KEYWORDS_REQUEST: token => callApi(`${PRIVATE_API_ROOT}/keywords/`, null, token),
  PICTOGRAMS_REQUEST: ({ locale, searchText }) =>
    callApi(`${PRIVATE_API_ROOT}/pictograms/${locale}/search/${searchText}`, {
      schema: searchPictogramSchema,
    }),
  NEW_PICTOGRAMS_REQUEST: ({ locale, updated }) => {
    const url = updated
      ? `${PRIVATE_API_ROOT}/pictograms/${locale}/lastUpdated/${updated}`
      : `${PRIVATE_API_ROOT}/pictograms/${locale}`
    return callApi(url, {
      schema: searchPictogramSchema,
    })
  },
  MATERIALS_REQUEST: ({ locale, searchText }) =>
    callApi(`${API_ROOT}/materials/${locale}/${searchText}`, {
      schema: searchMaterialSchema,
    }),
  PICTOGRAM_REQUEST: ({ idPictogram, locale }) => callApi(`${PRIVATE_API_ROOT}/pictograms/${locale}/${idPictogram}`),
  // token in options, because is not application/json
  PICTOGRAMS_UPLOAD_REQUEST: (files, token) => callApi(uploadPictograms.url, uploadPictograms.options(files, token)),
  PICTOGRAM_TYPE_REQUEST: idPictogram => callApi(`${PRIVATE_API_ROOT}/pictograms/types/${idPictogram}`),
  PICTOGRAM_KEYWORDS_REQUEST: ({ keywordsHintLocale, idPictogram }) =>
    callApi(`${PRIVATE_API_ROOT}/pictograms/keywords/${keywordsHintLocale}/${idPictogram}`),
  PICTOGRAM_UPDATE_REQUEST: ({ token, locale, pictogram }) =>
    callApi(pictogramUpdate.url, pictogramUpdate.options(locale, pictogram), token),
  PICTOGRAM_DELETE_REQUEST: ({ token, idPictogram }) =>
    callApi(pictogramDelete.url(idPictogram), pictogramDelete.options, token),
  LOGIN_REQUEST: ({ username, password }) => callApi(login.url, login.options(username, password)),
  SOCIAL_LOGIN_REQUEST: ({ socialToken, provider, locale }) =>
    callApi(socialLogin.url, socialLogin.options(socialToken, provider, locale)),
  SIGNUP_REQUEST: userData => callApi(signup.url, signup.options(userData)),
  USERS_REQUEST: ({ token, page = 1, pageSize = 50, search = '', role = '', sort = 'name', direction = 'asc' }) => {
    const query = qs.stringify({
      page,
      limit: pageSize,
      search: search || undefined,
      role: role || undefined,
      sort: sort || undefined,
      direction: direction || undefined,
    })
    return callApi(`${PRIVATE_API_ROOT}/users${query ? `?${query}` : ''}`, null, token)
  },
  USER_REQUEST: ({ token, id }) => callApi(`${PRIVATE_API_ROOT}/users/${id}`, null, token),
  USER_UPDATE_REQUEST: ({ token, userData }) => callApi(userUpdate.url(userData), userUpdate.options(userData), token),
  CATALOGS_REQUEST: () => callApi(`${PRIVATE_API_ROOT}/catalogs`),
  GENERATE_CATALOG: ({ language }) => callApi(generateCatalog.url(language), generateCatalog.options()),
  GENERATE_CATALOGS: () => callApi(generateCatalogs.url, generateCatalogs.options()),
  CATEGORIES_REQUEST: ({ locale, updated }) => callApi(`${PRIVATE_API_ROOT}/categories/${locale}/${updated}`),
  CATEGORIES_UPDATE_REQUEST: ({ token, locale, item, text, tags, keywords, lastUpdated }) =>
    callApi(categories.url, categories.options(locale, item, text, tags, keywords, lastUpdated), token),
  // import, same as update
  CATEGORIES_IMPORT_REQUEST: ({ token, data }) => callApi(categories.url, categories.options(data), token),
  CATEGORIES_ADD_REQUEST: ({ token, parentItem, data, locale, lastUpdated }) =>
    callApi(categoriesAdd.url, categoriesAdd.options(parentItem, data, locale, lastUpdated), token),
  CATEGORIES_DELETE_REQUEST: ({ token, locale, item, lastUpdated }) =>
    callApi(categoriesRemove.url, categoriesRemove.options(locale, item, lastUpdated), token),
  TRANSLATIONS_STATUS: locale => callApi(`${PRIVATE_API_ROOT}/translations/status/${locale}`),
  WORLD_LOCATIONS_REQUEST: ({ token, status, tipo, search } = {}) => {
    const query = qs.stringify({
      status: status !== undefined ? status : undefined,
      tipo: tipo || undefined,
      search: search || undefined,
      _t: Date.now(),
    })
    return callApi(`${PRIVATE_API_ROOT}/world${query ? `?${query}` : ''}`, { config: { cache: 'no-store' } }, token)
  },
  WORLD_LOCATION_REQUEST: ({ id, token }) => callApi(`${PRIVATE_API_ROOT}/world/${id}`, null, token),
  WORLD_LOCATION_CREATE_REQUEST: ({ data, token }) => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
    return callApi(
      `${PRIVATE_API_ROOT}/world`,
      {
        config: {
          method: 'POST',
          body: isFormData ? data : JSON.stringify(data),
          ...(!isFormData ? { headers: { 'Content-Type': 'application/json' } } : {}),
        },
      },
      token,
    )
  },
  WORLD_LOCATION_UPDATE_REQUEST: ({ id, data, token }) => {
    const isFormData = typeof FormData !== 'undefined' && data instanceof FormData
    return callApi(
      `${PRIVATE_API_ROOT}/world/${id}`,
      {
        config: {
          method: 'PUT',
          body: isFormData ? data : JSON.stringify(data),
          ...(!isFormData ? { headers: { 'Content-Type': 'application/json' } } : {}),
        },
      },
      token,
    )
  },
  // ARActivities shared links (moderation)
  SHARES_ADMIN_REQUEST: ({ token, status, q, generator, lang, sort, page, limit } = {}) => {
    const query = qs.stringify({
      status: status || undefined,
      q: q || undefined,
      generator: generator || undefined,
      lang: lang || undefined,
      sort: sort || undefined,
      page: page || undefined,
      limit: limit || undefined,
      _t: Date.now(),
    })
    return callApi(`${PRIVATE_API_ROOT}/shares/admin?${query}`, { config: { cache: 'no-store' } }, token)
  },
  SHARE_UPDATE_REQUEST: ({ id, data, token }) =>
    callApi(
      `${PRIVATE_API_ROOT}/shares/${id}`,
      {
        config: {
          method: 'PATCH',
          body: JSON.stringify(data),
          headers: { 'Content-Type': 'application/json' },
        },
      },
      token,
    ),
  SHARE_DELETE_REQUEST: ({ id, token }) =>
    callApi(`${PRIVATE_API_ROOT}/shares/${id}`, { config: { method: 'DELETE' } }, token),
  WORLD_LOCATION_DELETE_REQUEST: ({ id, token }) =>
    callApi(
      `${PRIVATE_API_ROOT}/world/${id}`,
      {
        config: {
          method: 'DELETE',
        },
      },
      token,
    ),
}

export default api
