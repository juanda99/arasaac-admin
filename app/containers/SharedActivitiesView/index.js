import React, { PureComponent, Fragment } from 'react'
import PropTypes from 'prop-types'
import { connect } from 'react-redux'
import { Link } from 'react-router-dom'
import { push } from 'connected-react-router'
import { FormattedMessage, injectIntl } from 'react-intl'

import Paper from '@material-ui/core/Paper'
import Tabs from '@material-ui/core/Tabs'
import Tab from '@material-ui/core/Tab'
import Table from '@material-ui/core/Table'
import TableHead from '@material-ui/core/TableHead'
import TableBody from '@material-ui/core/TableBody'
import TableRow from '@material-ui/core/TableRow'
import TableCell from '@material-ui/core/TableCell'
import TablePagination from '@material-ui/core/TablePagination'
import Button from '@material-ui/core/Button'
import IconButton from '@material-ui/core/IconButton'
import Dialog from '@material-ui/core/Dialog'
import DialogTitle from '@material-ui/core/DialogTitle'
import DialogContent from '@material-ui/core/DialogContent'
import DialogActions from '@material-ui/core/DialogActions'
import TextField from '@material-ui/core/TextField'
import MenuItem from '@material-ui/core/MenuItem'
import Checkbox from '@material-ui/core/Checkbox'
import FormControlLabel from '@material-ui/core/FormControlLabel'
import Chip from '@material-ui/core/Chip'
import Badge from '@material-ui/core/Badge'
import CircularProgress from '@material-ui/core/CircularProgress'
import Snackbar from '@material-ui/core/Snackbar'
import Tooltip from '@material-ui/core/Tooltip'
import Typography from '@material-ui/core/Typography'
import InputAdornment from '@material-ui/core/InputAdornment'

import SearchIcon from '@material-ui/icons/Search'
import RefreshIcon from '@material-ui/icons/Refresh'
import OpenInNewIcon from '@material-ui/icons/OpenInNew'
import VisibilityIcon from '@material-ui/icons/Visibility'
import VisibilityOffIcon from '@material-ui/icons/VisibilityOff'
import DoneAllIcon from '@material-ui/icons/DoneAll'
import DeleteIcon from '@material-ui/icons/Delete'
import FlagIcon from '@material-ui/icons/Flag'
import StarIcon from '@material-ui/icons/Star'
import StarBorderIcon from '@material-ui/icons/StarBorder'
import TranslateIcon from '@material-ui/icons/Translate'

import View from 'components/View'
import api from 'services'
import { languages as allLanguages } from 'utils/index'
import { logout } from 'containers/App/actions'
import { makeSelectHasUser } from 'containers/App/selectors'
import messages from './messages'

// Tabs, in order: the status filter of private-api /shares/admin
export const TABS = ['reported', 'hidden', 'featured', 'listed', 'all']
export const SORTS = [
  { value: 'recent', messageKey: 'sortRecent' },
  { value: 'reports', messageKey: 'sortReports' },
  { value: 'visits', messageKey: 'sortVisits' },
  { value: 'copies', messageKey: 'sortCopies' },
]
export const GENERATORS = [
  { value: 'generic', messageKey: 'genGeneric' },
  { value: 'bingo', messageKey: 'genBingo' },
  { value: 'timetable', messageKey: 'genTimetable' },
  { value: 'calendar', messageKey: 'genCalendar' },
  { value: 'intruders', messageKey: 'genIntruders' },
  { value: 'domino', messageKey: 'genDomino' },
  { value: 'cube', messageKey: 'genCube' },
  { value: 'arawrite', messageKey: 'genArawrite' },
]
export const SEARCH_DELAY_MS = 400

export const generatorLabel = (generator, formatMessage) => {
  const found = GENERATORS.find(g => g.value === generator)
  return found ? formatMessage(messages[found.messageKey]) : generator || ''
}

export const itemLanguages = item => {
  if (Array.isArray(item.languages)) return item.languages
  return item.lang ? [item.lang] : []
}

const LANGUAGE_TEXT_BY_CODE = allLanguages.reduce((acc, l) => ({ ...acc, [l.code]: l.text }), {})

export const formatDate = (value, intl) => {
  if (!value) return '-'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '-'
  return intl.formatDate(d, { year: 'numeric', month: '2-digit', day: '2-digit' })
}

const MODERATION_MESSAGES = {
  hidden: 'moderatedHidden',
  restored: 'moderatedRestored',
  dismissed: 'moderatedDismissed',
}

const styles = {
  headerWrapper: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '8px',
    flexWrap: 'wrap',
    gap: '16px',
  },
  filters: { display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', margin: '16px 0' },
  tableWrapper: { overflowX: 'auto' },
  preview: {
    width: '120px',
    height: '63px',
    objectFit: 'cover',
    borderRadius: '6px',
    display: 'block',
    backgroundColor: '#f0f0f0',
  },
  title: { fontWeight: 600 },
  description: {
    color: '#555',
    fontSize: '0.85rem',
    maxWidth: '320px',
    overflow: 'hidden',
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
  },
  small: { color: '#666', fontSize: '0.8rem' },
  chipListed: { backgroundColor: '#e8f5e9', color: '#2e7d32', fontWeight: 'bold' },
  chipUnlisted: { backgroundColor: '#eceff1', color: '#455a64' },
  chipHidden: { backgroundColor: '#ffebee', color: '#c62828', fontWeight: 'bold' },
  reportsCell: { backgroundColor: '#fff8e1' },
  reportItem: { marginBottom: '6px' },
  actionBtns: { display: 'flex', gap: '2px' },
}

export class SharedActivitiesView extends PureComponent {
  constructor(props) {
    super(props)
    this.state = {
      tab: 0,
      q: '',
      query: '',
      generator: '',
      lang: '',
      sort: 'recent',
      page: 0,
      rowsPerPage: 25,
      items: [],
      total: 0,
      counts: { all: 0, reported: 0, hidden: 0, featured: 0, listed: 0 },
      loading: false,
      error: false,
      expanded: {},
      busyId: null,
      toDelete: null,
      editingLanguages: null,
      snackbar: '',
    }
    this.requestId = 0
  }

  componentDidMount() {
    this.fetchShares()
  }

  componentWillUnmount() {
    clearTimeout(this.searchTimer)
  }

  handleUnauthorized = err => {
    if (err && err.message === 'UNAUTHORIZED') {
      this.props.onUnauthorized()
      return true
    }
    return false
  }

  fetchShares = async () => {
    const { token } = this.props
    const { tab, query, generator, lang, sort, page, rowsPerPage } = this.state
    this.requestId += 1
    const { requestId } = this
    this.setState({ loading: true, error: false })
    try {
      const result = await api.SHARES_ADMIN_REQUEST({
        token,
        status: TABS[tab],
        q: query,
        generator,
        lang,
        sort,
        page: page + 1,
        limit: rowsPerPage,
      })
      if (requestId !== this.requestId) return
      this.setState({
        items: (result && result.items) || [],
        total: (result && result.total) || 0,
        ...(result && result.counts ? { counts: result.counts } : {}),
        loading: false,
      })
    } catch (err) {
      if (requestId !== this.requestId) return
      if (this.handleUnauthorized(err)) return
      this.setState({ loading: false, error: true, items: [], total: 0 })
    }
  }

  // Changing a filter goes back to the first page
  updateAndFetch = changes => this.setState({ ...changes, page: changes.page || 0 }, this.fetchShares)

  handleTabChange = (event, tab) => this.updateAndFetch({ tab })

  handleSearchChange = event => {
    const q = event.target.value
    this.setState({ q })
    clearTimeout(this.searchTimer)
    this.searchTimer = setTimeout(() => this.updateAndFetch({ query: q.trim() }), SEARCH_DELAY_MS)
  }

  handleGeneratorChange = event => this.updateAndFetch({ generator: event.target.value })

  handleLanguageChange = event => this.updateAndFetch({ lang: event.target.value })

  handleSortChange = event => this.updateAndFetch({ sort: event.target.value })

  handleChangePage = (event, page) => this.updateAndFetch({ page })

  handleChangeRowsPerPage = event => this.updateAndFetch({ rowsPerPage: Number(event.target.value) })

  toggleReports = id => this.setState(({ expanded }) => ({ expanded: { ...expanded, [id]: !expanded[id] } }))

  notify = messageKey => this.setState({ snackbar: this.props.intl.formatMessage(messages[messageKey]) })

  // hidden: true | false, or { dismissReports: true }
  moderate = async (item, data, okMessage) => {
    const { token } = this.props
    this.setState({ busyId: item.id })
    try {
      await api.SHARE_UPDATE_REQUEST({ id: item.id, data, token })
      this.notify(okMessage)
      this.setState({ busyId: null }, this.fetchShares)
    } catch (err) {
      if (this.handleUnauthorized(err)) return
      this.notify('actionError')
      this.setState({ busyId: null })
    }
  }

  handleHide = item => this.moderate(item, { hidden: true }, 'hiddenOk')

  handleShow = item => this.moderate(item, { hidden: false }, 'shownOk')

  handleDismiss = item => this.moderate(item, { dismissReports: true }, 'dismissedOk')

  handleToggleFeatured = item =>
    this.moderate(item, { featured: !item.featured }, item.featured ? 'unfeaturedOk' : 'featuredOk')

  handleAskDelete = item => this.setState({ toDelete: item })

  handleCancelDelete = () => this.setState({ toDelete: null })

  handleOpenEditLanguages = item => {
    const current = itemLanguages(item)
    this.setState({
      editingLanguages: {
        item,
        languages: current,
        lastNonEmpty: current.length ? current : [item.lang || 'es'],
      },
    })
  }

  handleCloseEditLanguages = () => this.setState({ editingLanguages: null })

  handleEditLanguagesSelect = event => {
    const next = event.target.value
    this.setState(({ editingLanguages }) => {
      if (!editingLanguages) return null
      return {
        editingLanguages: {
          ...editingLanguages,
          languages: next,
          lastNonEmpty: next.length ? next : editingLanguages.lastNonEmpty,
        },
      }
    })
  }

  handleEditNoTextToggle = event => {
    const { checked } = event.target
    this.setState(({ editingLanguages }) => {
      if (!editingLanguages) return null
      const next = checked ? [] : editingLanguages.lastNonEmpty
      return {
        editingLanguages: {
          ...editingLanguages,
          languages: next,
        },
      }
    })
  }

  handleSaveLanguages = async () => {
    const { editingLanguages } = this.state
    if (!editingLanguages) return
    const { item, languages } = editingLanguages
    this.setState({ editingLanguages: null })
    await this.moderate(item, { languages }, 'languagesOk')
  }

  handleConfirmDelete = async () => {
    const { token } = this.props
    const { toDelete: item } = this.state
    if (!item) return
    this.setState({ toDelete: null, busyId: item.id })
    try {
      await api.SHARE_DELETE_REQUEST({ id: item.id, token })
      this.notify('deletedOk')
      this.setState({ busyId: null }, this.fetchShares)
    } catch (err) {
      if (this.handleUnauthorized(err)) return
      this.notify('actionError')
      this.setState({ busyId: null })
    }
  }

  handleSnackbarClose = () => this.setState({ snackbar: '' })

  renderStatus(item) {
    const { intl } = this.props
    const { formatMessage } = intl
    let chip
    if (item.hidden) {
      chip = (
        <Tooltip title={formatMessage(messages.hiddenHelp)}>
          <Chip size="small" style={styles.chipHidden} label={formatMessage(messages.statusHidden)} />
        </Tooltip>
      )
    } else if (item.listed) {
      chip = <Chip size="small" style={styles.chipListed} label={formatMessage(messages.statusListed)} />
    } else {
      chip = <Chip size="small" style={styles.chipUnlisted} label={formatMessage(messages.statusUnlisted)} />
    }
    const featured = item.featured ? (
      <Chip
        size="small"
        icon={<StarIcon style={{ color: '#f9a825' }} />}
        style={{ ...styles.chipListed, marginLeft: '4px' }}
        label={formatMessage(messages.statusFeatured)}
        data-test="featured-chip"
      />
    ) : null
    const moderation = item.moderation && MODERATION_MESSAGES[item.moderation.action]
    return (
      <Fragment>
        {chip}
        {featured}
        {moderation && (
          <div style={{ ...styles.small, marginTop: '4px' }} data-test="moderation">
            {formatMessage(messages[moderation], {
              name: (item.moderation.by && (item.moderation.by.name || item.moderation.by.email)) || '-',
              date: formatDate(item.moderation.at, intl),
            })}
          </div>
        )}
      </Fragment>
    )
  }

  renderReports(item) {
    const { intl } = this.props
    const { formatMessage } = intl
    return (
      <TableRow>
        <TableCell colSpan={8} style={styles.reportsCell}>
          {item.reports.map(report => (
            <div key={`${report.user.id}-${report.at}`} style={styles.reportItem}>
              <Typography variant="body2">
                <FlagIcon
                  fontSize="inherit"
                  style={{ color: '#e65100', marginRight: '6px', verticalAlign: 'middle' }}
                />
                {report.reason || <em>{formatMessage(messages.noReason)}</em>}
              </Typography>
              <div style={styles.small}>
                {formatMessage(messages.reportedBy, {
                  name: [report.user.name, report.user.email].filter(Boolean).join(' · ') || report.user.id,
                  date: formatDate(report.at, intl),
                })}
              </div>
            </div>
          ))}
          {item.dismissedReportsCount > 0 && (
            <div style={styles.small}>
              {formatMessage(messages.previousReports, { count: item.dismissedReportsCount })}
            </div>
          )}
        </TableCell>
      </TableRow>
    )
  }

  renderRow(item) {
    const { intl } = this.props
    const { formatMessage } = intl
    const { expanded, busyId } = this.state
    const busy = busyId === item.id
    const canDismiss = item.reportsCount > 0 && !item.hidden
    // Featuring only makes sense for activities shown in the public search
    const canFeature = item.featured || (item.listed && !item.hidden)
    let featureTitle = messages.feature
    if (item.featured) featureTitle = messages.unfeature
    else if (!canFeature) featureTitle = messages.featureOnlyListed
    const title = item.title || formatMessage(messages.untitled)
    const openUrl = `${item.url}?edit`
    const author = item.author || {}
    const langs = itemLanguages(item)
    const langText = langs.length ? langs.join(', ') : formatMessage(messages.noTextBadge)
    return (
      <Fragment key={item.id}>
        <TableRow hover data-test="share-row">
          <TableCell>
            <a href={openUrl} target="_blank" rel="noopener noreferrer">
              <img src={item.image} alt="" style={styles.preview} loading="lazy" />
            </a>
          </TableCell>
          <TableCell>
            <a href={openUrl} target="_blank" rel="noopener noreferrer" style={styles.title}>
              {title}
            </a>
            {item.description && <div style={styles.description}>{item.description}</div>}
            <div style={styles.small} data-test="share-meta">
              {generatorLabel(item.generator, formatMessage)} · {langText} · {item.id}
            </div>
          </TableCell>
          <TableCell>
            {author.id ? (
              <Link to={`/users/${author.id}`}>{author.name || formatMessage(messages.unknownAuthor)}</Link>
            ) : (
              formatMessage(messages.unknownAuthor)
            )}
            {author.email && <div style={styles.small}>{author.email}</div>}
          </TableCell>
          <TableCell>{formatDate(item.createdAt, intl)}</TableCell>
          <TableCell>
            <div style={styles.small}>{formatMessage(messages.visits, { count: item.visits || 0 })}</div>
            <div style={styles.small}>{formatMessage(messages.copies, { count: item.copies || 0 })}</div>
          </TableCell>
          <TableCell>{this.renderStatus(item)}</TableCell>
          <TableCell>
            {item.reportsCount > 0 ? (
              <Button
                size="small"
                startIcon={<FlagIcon style={{ color: '#e65100' }} />}
                onClick={() => this.toggleReports(item.id)}
                title={formatMessage(expanded[item.id] ? messages.hideReports : messages.showReports)}
                data-test="toggle-reports"
              >
                {item.reportsCount}
              </Button>
            ) : (
              <span style={styles.small}>0</span>
            )}
          </TableCell>
          <TableCell>
            <div style={styles.actionBtns}>
              <Tooltip title={formatMessage(messages.open)}>
                <IconButton size="small" href={openUrl} target="_blank" rel="noopener noreferrer">
                  <OpenInNewIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {item.hidden ? (
                <Tooltip title={formatMessage(messages.show)}>
                  <span>
                    <IconButton size="small" onClick={() => this.handleShow(item)} disabled={busy} data-test="show">
                      <VisibilityIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              ) : (
                <Tooltip title={formatMessage(messages.hide)}>
                  <span>
                    <IconButton size="small" onClick={() => this.handleHide(item)} disabled={busy} data-test="hide">
                      <VisibilityOffIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              )}
              {canDismiss && (
                <Tooltip title={formatMessage(messages.dismissReports)}>
                  <span>
                    <IconButton
                      size="small"
                      onClick={() => this.handleDismiss(item)}
                      disabled={busy}
                      data-test="dismiss"
                    >
                      <DoneAllIcon fontSize="small" />
                    </IconButton>
                  </span>
                </Tooltip>
              )}
              <Tooltip title={formatMessage(featureTitle)}>
                <span>
                  <IconButton
                    size="small"
                    onClick={() => this.handleToggleFeatured(item)}
                    disabled={busy || !canFeature}
                    style={item.featured ? { color: '#f9a825' } : undefined}
                    data-test="feature"
                  >
                    {item.featured ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={formatMessage(messages.editLanguages)}>
                <span>
                  <IconButton
                    size="small"
                    onClick={() => this.handleOpenEditLanguages(item)}
                    disabled={busy}
                    data-test="edit-languages"
                  >
                    <TranslateIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
              <Tooltip title={formatMessage(messages.delete)}>
                <span>
                  <IconButton
                    size="small"
                    onClick={() => this.handleAskDelete(item)}
                    disabled={busy}
                    style={{ color: '#c62828' }}
                    data-test="delete"
                  >
                    <DeleteIcon fontSize="small" />
                  </IconButton>
                </span>
              </Tooltip>
            </div>
          </TableCell>
        </TableRow>
        {expanded[item.id] && item.reportsCount > 0 && this.renderReports(item)}
      </Fragment>
    )
  }

  renderTable() {
    const { intl } = this.props
    const { formatMessage } = intl
    const { items, loading, error, tab, total, page, rowsPerPage } = this.state
    if (loading) {
      return (
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <CircularProgress />
        </div>
      )
    }
    if (error) {
      return (
        <div style={{ textAlign: 'center', padding: '40px' }} data-test="load-error">
          <Typography>{formatMessage(messages.loadError)}</Typography>
          <Button startIcon={<RefreshIcon />} onClick={this.fetchShares} style={{ marginTop: '12px' }}>
            {formatMessage(messages.refresh)}
          </Button>
        </div>
      )
    }
    if (items.length === 0) {
      return (
        <div style={{ textAlign: 'center', padding: '40px' }} data-test="empty">
          <Typography color="textSecondary">
            {formatMessage(
              // eslint-disable-next-line no-nested-ternary
              TABS[tab] === 'reported'
                ? messages.emptyReported
                : TABS[tab] === 'featured'
                  ? messages.emptyFeatured
                  : messages.empty,
            )}
          </Typography>
        </div>
      )
    }
    return (
      <div style={styles.tableWrapper}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>{formatMessage(messages.preview)}</TableCell>
              <TableCell>{formatMessage(messages.activity)}</TableCell>
              <TableCell>{formatMessage(messages.author)}</TableCell>
              <TableCell>{formatMessage(messages.date)}</TableCell>
              <TableCell>{formatMessage(messages.usage)}</TableCell>
              <TableCell>{formatMessage(messages.status)}</TableCell>
              <TableCell>{formatMessage(messages.reports)}</TableCell>
              <TableCell>{formatMessage(messages.actions)}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>{items.map(item => this.renderRow(item))}</TableBody>
        </Table>
        <TablePagination
          rowsPerPageOptions={[10, 25, 50, 100]}
          component="div"
          count={total}
          rowsPerPage={rowsPerPage}
          page={page}
          onChangePage={this.handleChangePage}
          onChangeRowsPerPage={this.handleChangeRowsPerPage}
        />
      </div>
    )
  }

  render() {
    const { intl } = this.props
    const { formatMessage } = intl
    const { tab, q, generator, lang, sort, counts, toDelete, editingLanguages, snackbar } = this.state
    const tabLabel = (key, count, color) => (
      <Badge color={color} badgeContent={count} invisible={!count} max={9999} style={{ paddingRight: '14px' }}>
        <FormattedMessage {...messages[key]} />
      </Badge>
    )
    return (
      <View left right>
        <div style={styles.headerWrapper}>
          <Typography variant="h5" component="h1">
            <FormattedMessage {...messages.header} />
          </Typography>
          <Button variant="outlined" color="primary" startIcon={<RefreshIcon />} onClick={this.fetchShares}>
            <FormattedMessage {...messages.refresh} />
          </Button>
        </div>
        <Typography variant="body2" color="textSecondary">
          <FormattedMessage {...messages.intro} />
        </Typography>

        <div style={styles.filters}>
          <TextField
            placeholder={formatMessage(messages.searchPlaceholder)}
            value={q}
            onChange={this.handleSearchChange}
            variant="outlined"
            size="small"
            style={{ minWidth: '340px', flex: 1 }}
            InputProps={{
              inputProps: { 'data-test': 'search' },
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon color="action" />
                </InputAdornment>
              ),
            }}
          />
          <TextField
            select
            value={generator}
            onChange={this.handleGeneratorChange}
            variant="outlined"
            size="small"
            style={{ minWidth: '170px' }}
            SelectProps={{ displayEmpty: true }}
          >
            <MenuItem value="">
              <em>{formatMessage(messages.allTypes)}</em>
            </MenuItem>
            {GENERATORS.map(g => (
              <MenuItem key={g.value} value={g.value}>
                {formatMessage(messages[g.messageKey])}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            value={lang}
            onChange={this.handleLanguageChange}
            variant="outlined"
            size="small"
            style={{ minWidth: '190px' }}
            SelectProps={{ displayEmpty: true, inputProps: { 'data-test': 'lang-filter' } }}
          >
            <MenuItem value="">
              <em>{formatMessage(messages.allLanguages)}</em>
            </MenuItem>
            <MenuItem value="none">{formatMessage(messages.noText)}</MenuItem>
            {allLanguages.map(l => (
              <MenuItem key={l.code} value={l.code}>
                {l.text} ({l.code})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label={formatMessage(messages.sortBy)}
            value={sort}
            onChange={this.handleSortChange}
            variant="outlined"
            size="small"
            style={{ minWidth: '170px' }}
          >
            {SORTS.map(s => (
              <MenuItem key={s.value} value={s.value}>
                {formatMessage(messages[s.messageKey])}
              </MenuItem>
            ))}
          </TextField>
        </div>

        <Paper elevation={1}>
          <Tabs value={tab} onChange={this.handleTabChange} indicatorColor="primary" textColor="primary">
            <Tab label={tabLabel('reportedTab', counts.reported, 'secondary')} />
            <Tab label={tabLabel('hiddenTab', counts.hidden, 'default')} />
            <Tab label={tabLabel('featuredTab', counts.featured, 'default')} />
            <Tab label={tabLabel('listedTab', counts.listed, 'default')} />
            <Tab label={tabLabel('allTab', counts.all, 'default')} />
          </Tabs>
          {this.renderTable()}
        </Paper>

        <Dialog open={Boolean(editingLanguages)} onClose={this.handleCloseEditLanguages} fullWidth maxWidth="xs">
          <DialogTitle>{formatMessage(messages.editLanguagesTitle)}</DialogTitle>
          <DialogContent>
            {editingLanguages && (
              <Fragment>
                <TextField
                  select
                  fullWidth
                  variant="outlined"
                  size="small"
                  label={formatMessage(messages.languagesLabel)}
                  value={editingLanguages.languages}
                  disabled={editingLanguages.languages.length === 0}
                  onChange={this.handleEditLanguagesSelect}
                  margin="dense"
                  SelectProps={{
                    multiple: true,
                    inputProps: { 'data-test': 'edit-languages-select' },
                    renderValue: selected =>
                      selected.map(code => LANGUAGE_TEXT_BY_CODE[code] || code.toUpperCase()).join(', '),
                  }}
                >
                  {allLanguages.map(l => (
                    <MenuItem key={l.code} value={l.code}>
                      <Checkbox checked={editingLanguages.languages.indexOf(l.code) > -1} size="small" />
                      {l.text} ({l.code})
                    </MenuItem>
                  ))}
                </TextField>
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={editingLanguages.languages.length === 0}
                      onChange={this.handleEditNoTextToggle}
                      inputProps={{ 'data-test': 'edit-languages-notext' }}
                    />
                  }
                  label={formatMessage(messages.noText)}
                />
              </Fragment>
            )}
          </DialogContent>
          <DialogActions>
            <Button onClick={this.handleCloseEditLanguages}>{formatMessage(messages.cancel)}</Button>
            <Button variant="contained" color="primary" onClick={this.handleSaveLanguages} data-test="save-languages">
              {formatMessage(messages.save)}
            </Button>
          </DialogActions>
        </Dialog>

        <Dialog open={Boolean(toDelete)} onClose={this.handleCancelDelete}>
          <DialogTitle>{formatMessage(messages.confirmDeleteTitle)}</DialogTitle>
          <DialogContent>
            <Typography>
              {formatMessage(messages.confirmDelete, {
                title: (toDelete && toDelete.title) || formatMessage(messages.untitled),
              })}
            </Typography>
          </DialogContent>
          <DialogActions>
            <Button onClick={this.handleCancelDelete}>{formatMessage(messages.cancel)}</Button>
            <Button
              variant="contained"
              style={{ backgroundColor: '#d32f2f', color: '#fff' }}
              onClick={this.handleConfirmDelete}
              data-test="confirm-delete"
            >
              {formatMessage(messages.delete)}
            </Button>
          </DialogActions>
        </Dialog>

        <Snackbar
          open={Boolean(snackbar)}
          autoHideDuration={4000}
          onClose={this.handleSnackbarClose}
          message={snackbar}
        />
      </View>
    )
  }
}

SharedActivitiesView.propTypes = {
  token: PropTypes.string.isRequired,
  intl: PropTypes.object.isRequired,
  onUnauthorized: PropTypes.func.isRequired,
}

const mapStateToProps = state => ({
  token: makeSelectHasUser()(state),
})

export const mapDispatchToProps = dispatch => ({
  onUnauthorized: () => {
    dispatch(logout())
    dispatch(push(encodeURI('/signin?redirect=/shared-activities')))
  },
})

export default connect(
  mapStateToProps,
  mapDispatchToProps,
)(injectIntl(SharedActivitiesView))
