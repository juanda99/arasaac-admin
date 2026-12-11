import React from 'react'
import { shallow } from 'enzyme'
import { push } from 'connected-react-router'
import api from 'services'
import { logout } from 'containers/App/actions'
import {
  SharedActivitiesView,
  mapDispatchToProps,
  TABS,
  generatorLabel,
  itemLanguages,
  formatDate,
  SEARCH_DELAY_MS,
} from '../index'

jest.mock('services', () => ({
  SHARES_ADMIN_REQUEST: jest.fn(),
  SHARE_UPDATE_REQUEST: jest.fn(),
  SHARE_DELETE_REQUEST: jest.fn(),
}))

const interpolate = (msg, values) =>
  Object.entries(values || {}).reduce(
    (text, [key, value]) => text.replace(`{${key}}`, value),
    (msg && msg.defaultMessage) || '',
  )

const mockProps = {
  token: 'test_token',
  onUnauthorized: jest.fn(),
  intl: {
    formatMessage: interpolate,
    formatDate: d => d.toISOString().slice(0, 10),
  },
}

const reported = {
  id: 'Ab3xK9pQ',
  title: 'Bingo de la granja',
  description: 'Para infantil',
  generator: 'bingo',
  lang: 'es',
  createdAt: '2026-11-20T10:00:00.000Z',
  visits: 12,
  copies: 3,
  listed: true,
  hidden: false,
  url: 'https://aractivities.arasaac.org/s/Ab3xK9pQ',
  image: 'https://privateapi.arasaac.org/api/shares/Ab3xK9pQ/og.png',
  author: { id: '60d5ec49f1b2c82d88c8888a', name: 'Ana', email: 'ana@example.org' },
  reportsCount: 2,
  reports: [
    { reason: 'Datos de alumnos', at: '2026-11-21T10:00:00.000Z', user: { id: 'u1', name: 'Luis', email: 'l@x.org' } },
    { reason: '', at: '2026-11-22T10:00:00.000Z', user: { id: 'u2', name: '', email: '' } },
  ],
  dismissedReportsCount: 1,
  moderation: { action: 'restored', at: '2026-11-15T10:00:00.000Z', by: { id: 'a1', name: 'Admin' } },
}

const hiddenItem = { ...reported, id: 'Zz9yX8wV', hidden: true, reportsCount: 0, reports: [], moderation: null }

const page = (items, extra = {}) => ({
  total: items.length,
  page: 1,
  limit: 25,
  counts: { all: 5, reported: 1, hidden: 1, featured: 1, listed: 3 },
  items,
  ...extra,
})

const mount = async () => {
  const wrapper = shallow(<SharedActivitiesView {...mockProps} />)
  await wrapper.instance().fetchShares()
  wrapper.update()
  return wrapper
}

const lastRequest = () => api.SHARES_ADMIN_REQUEST.mock.calls[api.SHARES_ADMIN_REQUEST.mock.calls.length - 1][0]

describe('<SharedActivitiesView />', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    api.SHARES_ADMIN_REQUEST.mockResolvedValue(page([reported]))
    api.SHARE_UPDATE_REQUEST.mockResolvedValue({})
    api.SHARE_DELETE_REQUEST.mockResolvedValue(null)
  })

  it('starts on the reported tab and loads the first page with the tab counters', async () => {
    const wrapper = await mount()
    expect(TABS[wrapper.state('tab')]).toBe('reported')
    expect(lastRequest()).toEqual({
      token: 'test_token',
      status: 'reported',
      q: '',
      generator: '',
      lang: '',
      sort: 'recent',
      page: 1,
      limit: 25,
    })
    expect(wrapper.state('items')).toEqual([reported])
    expect(wrapper.state('counts')).toEqual({ all: 5, reported: 1, hidden: 1, featured: 1, listed: 3 })
    expect(wrapper.find('[data-test="share-row"]').length).toBe(1)
  })

  it('changing tab, type, order or page asks the server again (back to page 1 on filters)', async () => {
    const wrapper = await mount()
    wrapper.instance().handleChangePage(null, 2)
    await Promise.resolve()
    expect(lastRequest()).toMatchObject({ page: 3 })

    wrapper.instance().handleTabChange(null, 1)
    expect(lastRequest()).toMatchObject({ status: 'hidden', page: 1 })
    wrapper.instance().handleGeneratorChange({ target: { value: 'bingo' } })
    expect(lastRequest()).toMatchObject({ status: 'hidden', generator: 'bingo' })
    wrapper.instance().handleLanguageChange({ target: { value: 'en' } })
    expect(lastRequest()).toMatchObject({ status: 'hidden', generator: 'bingo', lang: 'en', page: 1 })
    wrapper.instance().handleLanguageChange({ target: { value: 'none' } })
    expect(lastRequest()).toMatchObject({ lang: 'none', page: 1 })
    wrapper.instance().handleSortChange({ target: { value: 'reports' } })
    expect(lastRequest()).toMatchObject({ sort: 'reports', generator: 'bingo', lang: 'none' })
    wrapper.instance().handleChangeRowsPerPage({ target: { value: '50' } })
    expect(lastRequest()).toMatchObject({ limit: 50, page: 1 })
  })

  it('searches after the admin stops typing', async () => {
    jest.useFakeTimers()
    try {
      const wrapper = await mount()
      const calls = api.SHARES_ADMIN_REQUEST.mock.calls.length
      wrapper.instance().handleSearchChange({ target: { value: 'gra' } })
      wrapper.instance().handleSearchChange({ target: { value: ' granja ' } })
      expect(api.SHARES_ADMIN_REQUEST.mock.calls.length).toBe(calls)
      jest.advanceTimersByTime(SEARCH_DELAY_MS)
      expect(api.SHARES_ADMIN_REQUEST.mock.calls.length).toBe(calls + 1)
      expect(lastRequest()).toMatchObject({ q: 'granja', page: 1 })
    } finally {
      jest.useRealTimers()
    }
  })

  it('shows the reports with reason, reporter and the reviewed ones', async () => {
    const wrapper = await mount()
    expect(wrapper.find({ colSpan: 8 }).length).toBe(0)
    wrapper.find('[data-test="toggle-reports"]').simulate('click')
    const reports = wrapper.find({ colSpan: 8 }).html()
    expect(reports).toContain('Datos de alumnos')
    expect(reports).toContain('Luis · l@x.org')
    expect(reports).toContain('(no reason given)')
    expect(reports).toContain('1 reports already reviewed')
  })

  it('says who moderated it and when', async () => {
    const wrapper = await mount()
    expect(wrapper.find('[data-test="moderation"]').text()).toBe('Shown again by Admin on 2026-11-15')
  })

  it('hides a visible activity and reloads', async () => {
    const wrapper = await mount()
    const calls = api.SHARES_ADMIN_REQUEST.mock.calls.length
    await wrapper.instance().handleHide(reported)
    expect(api.SHARE_UPDATE_REQUEST).toHaveBeenCalledWith({
      id: 'Ab3xK9pQ',
      data: { hidden: true },
      token: 'test_token',
    })
    expect(wrapper.state('snackbar')).toBe('Activity hidden')
    expect(api.SHARES_ADMIN_REQUEST.mock.calls.length).toBe(calls + 1)
  })

  it('shows a hidden activity again', async () => {
    api.SHARES_ADMIN_REQUEST.mockResolvedValue(page([hiddenItem]))
    const wrapper = await mount()
    expect(wrapper.find('[data-test="show"]').length).toBe(1)
    expect(wrapper.find('[data-test="hide"]').length).toBe(0)
    await wrapper.instance().handleShow(hiddenItem)
    expect(api.SHARE_UPDATE_REQUEST).toHaveBeenCalledWith({
      id: 'Zz9yX8wV',
      data: { hidden: false },
      token: 'test_token',
    })
    expect(wrapper.state('snackbar')).toBe('Activity visible again')
  })

  it('dismisses the reports of an activity that is fine', async () => {
    const wrapper = await mount()
    expect(wrapper.find('[data-test="dismiss"]').length).toBe(1)
    await wrapper.instance().handleDismiss(reported)
    expect(api.SHARE_UPDATE_REQUEST).toHaveBeenCalledWith({
      id: 'Ab3xK9pQ',
      data: { dismissReports: true },
      token: 'test_token',
    })
    expect(wrapper.state('snackbar')).toBe('Reports dismissed')
  })

  it('deletes only after confirming', async () => {
    const wrapper = await mount()
    wrapper.instance().handleAskDelete(reported)
    expect(wrapper.state('toDelete')).toBe(reported)
    expect(api.SHARE_DELETE_REQUEST).not.toHaveBeenCalled()
    await wrapper.instance().handleConfirmDelete()
    expect(api.SHARE_DELETE_REQUEST).toHaveBeenCalledWith({ id: 'Ab3xK9pQ', token: 'test_token' })
    expect(wrapper.state('toDelete')).toBeNull()
    expect(wrapper.state('snackbar')).toBe('Link deleted')
  })

  it('cancelling the deletion deletes nothing', async () => {
    const wrapper = await mount()
    wrapper.instance().handleAskDelete(reported)
    wrapper.instance().handleCancelDelete()
    expect(wrapper.state('toDelete')).toBeNull()
    expect(api.SHARE_DELETE_REQUEST).not.toHaveBeenCalled()
  })

  it('tells the admin when a change fails', async () => {
    api.SHARE_UPDATE_REQUEST.mockRejectedValue(new Error('Forbidden'))
    const wrapper = await mount()
    const calls = api.SHARES_ADMIN_REQUEST.mock.calls.length
    await wrapper.instance().handleHide(reported)
    expect(wrapper.state('snackbar')).toBe('The change could not be saved')
    expect(wrapper.state('busyId')).toBeNull()
    // nothing changed: no reload
    expect(api.SHARES_ADMIN_REQUEST.mock.calls.length).toBe(calls)
  })

  it('shows an error with a retry button when loading fails', async () => {
    api.SHARES_ADMIN_REQUEST.mockRejectedValue(new Error('Server error'))
    const wrapper = await mount()
    expect(wrapper.state('error')).toBe(true)
    expect(wrapper.find('[data-test="load-error"]').length).toBe(1)
    expect(mockProps.onUnauthorized).not.toHaveBeenCalled()
  })

  it('redirects to signin when the session is expired while loading', async () => {
    api.SHARES_ADMIN_REQUEST.mockRejectedValue(new Error('UNAUTHORIZED'))
    const wrapper = await mount()
    expect(mockProps.onUnauthorized).toHaveBeenCalled()
    expect(wrapper.state('error')).toBe(false)
  })

  it('redirects to signin when the session is expired during moderation', async () => {
    api.SHARE_UPDATE_REQUEST.mockRejectedValue(new Error('UNAUTHORIZED'))
    const wrapper = await mount()
    await wrapper.instance().handleHide(reported)
    expect(mockProps.onUnauthorized).toHaveBeenCalledTimes(1)
    expect(wrapper.state('snackbar')).toBe('')
  })

  it('redirects to signin when the session is expired during deletion', async () => {
    api.SHARE_DELETE_REQUEST.mockRejectedValue(new Error('UNAUTHORIZED'))
    const wrapper = await mount()
    wrapper.instance().handleAskDelete(reported)
    await wrapper.instance().handleConfirmDelete()
    expect(mockProps.onUnauthorized).toHaveBeenCalledTimes(1)
    expect(wrapper.state('snackbar')).toBe('')
  })

  it('logs out and redirects back to shared activities on unauthorized', () => {
    const dispatch = jest.fn()
    mapDispatchToProps(dispatch).onUnauthorized()
    expect(dispatch).toHaveBeenNthCalledWith(1, logout())
    expect(dispatch).toHaveBeenNthCalledWith(2, push('/signin?redirect=/shared-activities'))
  })

  it('has a friendly empty state for the reported tab', async () => {
    api.SHARES_ADMIN_REQUEST.mockResolvedValue(page([]))
    const wrapper = await mount()
    expect(wrapper.find('[data-test="empty"]').html()).toContain('No reported activities')
  })

  it('ignores the answer of an older request', async () => {
    let resolveFirst
    api.SHARES_ADMIN_REQUEST.mockImplementationOnce(
      () =>
        new Promise(resolve => {
          resolveFirst = resolve
        }),
    )
    const wrapper = shallow(<SharedActivitiesView {...mockProps} />)
    api.SHARES_ADMIN_REQUEST.mockResolvedValue(page([hiddenItem]))
    await wrapper.instance().fetchShares()
    resolveFirst(page([reported]))
    await Promise.resolve()
    expect(wrapper.state('items')).toEqual([hiddenItem])
  })

  it('features a published activity and removes it from featured', async () => {
    const wrapper = await mount()
    expect(wrapper.find('[data-test="featured-chip"]').length).toBe(0)
    await wrapper.instance().handleToggleFeatured(reported)
    expect(api.SHARE_UPDATE_REQUEST).toHaveBeenCalledWith({
      id: 'Ab3xK9pQ',
      data: { featured: true },
      token: 'test_token',
    })
    expect(wrapper.state('snackbar')).toBe('Activity featured')
    await wrapper.instance().handleToggleFeatured({ ...reported, featured: true })
    expect(api.SHARE_UPDATE_REQUEST).toHaveBeenLastCalledWith({
      id: 'Ab3xK9pQ',
      data: { featured: false },
      token: 'test_token',
    })
    expect(wrapper.state('snackbar')).toBe('Activity no longer featured')
  })

  it('shows the featured label, and only lets feature activities in the search', async () => {
    api.SHARES_ADMIN_REQUEST.mockResolvedValue(
      page([{ ...reported, featured: true }, { ...hiddenItem, listed: false }]),
    )
    const wrapper = await mount()
    expect(wrapper.find('[data-test="featured-chip"]').length).toBe(1)
    const stars = wrapper.find('[data-test="feature"]')
    expect(stars.at(0).prop('disabled')).toBe(false)
    expect(stars.at(1).prop('disabled')).toBe(true)
  })

  it('has a featured tab with its own empty message', async () => {
    api.SHARES_ADMIN_REQUEST.mockResolvedValue(page([]))
    const wrapper = await mount()
    wrapper.instance().handleTabChange(null, TABS.indexOf('featured'))
    expect(lastRequest()).toMatchObject({ status: 'featured', page: 1 })
    await wrapper.instance().fetchShares()
    wrapper.update()
    expect(wrapper.find('[data-test="empty"]').html()).toContain('No featured activities yet')
  })

  it('displays multiple languages or "No text" and lets admins edit an activity languages', async () => {
    const bilingual = { ...reported, languages: ['es', 'en'] }
    const noText = { ...hiddenItem, id: 'Nt1xK9pQ', languages: [] }
    api.SHARES_ADMIN_REQUEST.mockResolvedValue(page([bilingual, noText]))
    const wrapper = await mount()
    const metas = wrapper.find('[data-test="share-meta"]')
    expect(metas.at(0).text()).toContain('es, en')
    expect(metas.at(1).text()).toContain('No text')

    // Open language editor for the bilingual item, change languages and save
    wrapper.instance().handleOpenEditLanguages(bilingual)
    expect(wrapper.state('editingLanguages').languages).toEqual(['es', 'en'])
    wrapper.instance().handleEditLanguagesSelect({ target: { value: ['fr', 'es'] } })
    await wrapper.instance().handleSaveLanguages()
    expect(api.SHARE_UPDATE_REQUEST).toHaveBeenCalledWith({
      id: bilingual.id,
      data: { languages: ['fr', 'es'] },
      token: 'test_token',
    })
    expect(wrapper.state('snackbar')).toBe('Languages updated')

    // Toggle "No text" and save empty languages []
    wrapper.instance().handleOpenEditLanguages(bilingual)
    wrapper.instance().handleEditNoTextToggle({ target: { checked: true } })
    expect(wrapper.state('editingLanguages').languages).toEqual([])
    await wrapper.instance().handleSaveLanguages()
    expect(api.SHARE_UPDATE_REQUEST).toHaveBeenLastCalledWith({
      id: bilingual.id,
      data: { languages: [] },
      token: 'test_token',
    })
  })
})

describe('helpers', () => {
  it('names the activity types', () => {
    const formatMessage = msg => msg.defaultMessage
    expect(generatorLabel('generic', formatMessage)).toBe('Board')
    expect(generatorLabel('bingo', formatMessage)).toBe('Bingo')
    expect(generatorLabel('other', formatMessage)).toBe('other')
  })

  it('resolves item languages with fallback to legacy lang', () => {
    expect(itemLanguages({ lang: 'es', languages: ['es', 'en'] })).toEqual(['es', 'en'])
    expect(itemLanguages({ lang: 'es', languages: [] })).toEqual([])
    expect(itemLanguages({ lang: 'fr' })).toEqual(['fr'])
    expect(itemLanguages({})).toEqual([])
  })

  it('formats dates and tolerates missing ones', () => {
    const intl = { formatDate: d => d.toISOString().slice(0, 10) }
    expect(formatDate('2026-11-20T10:00:00.000Z', intl)).toBe('2026-11-20')
    expect(formatDate(null, intl)).toBe('-')
    expect(formatDate('nope', intl)).toBe('-')
  })
})
