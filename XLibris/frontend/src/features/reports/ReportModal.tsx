import {useEffect, useRef, useState, type ChangeEvent, type SyntheticEvent} from 'react'
import {ApiError} from '../../api/client'
import {getCurrentUser} from '../auth/api'
import type {LoanCard} from '../loans/api'
import {
    analyzeBookCondition,
    createLoanReport,
    updateReport,
    type BookConditionAnalysis,
    type Report,
    type ReportType,
} from './api'
import {reportTypeLabels} from './labels'
import './ReportModal.css'

type Props = {
    accessToken: string
    loan: LoanCard
    report?: Report
    onClose: () => void
    onSubmitted: (report: Report) => void
    onUnauthorized: () => void
}

const reportTypes = Object.keys(reportTypeLabels) as ReportType[]
const DESCRIPTION_LIMIT = 1000

function formatAnalysis(analysis: BookConditionAnalysis) {
    const lines = [`Аналіз фото (ШІ): стан — ${analysis.overallCondition}. ${analysis.summary}`]
    for (const damage of analysis.damages) {
        lines.push(`• ${damage.type} (${damage.severity}): ${damage.description}`)
    }
    return lines.join('\n')
}

export function ReportModal({accessToken, loan, report, onClose, onSubmitted, onUnauthorized}: Props) {
    const isEdit = report !== undefined

    const [type, setType] = useState<ReportType>(
        report?.type ?? (loan.status === 'OVERDUE' ? 'OVERDUE_RETURN' : 'DAMAGED_BOOK'),
    )
    const [title, setTitle] = useState(report?.title ?? '')
    const [description, setDescription] = useState(report?.description ?? '')
    const [evidenceUrl, setEvidenceUrl] = useState(report?.evidenceUrl ?? '')
    const [userId, setUserId] = useState<string | null>(null)
    const [isSubmitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')

    const [photoPreview, setPhotoPreview] = useState<string | null>(null)
    const [analysis, setAnalysis] = useState<BookConditionAnalysis | null>(null)
    const [isAnalyzing, setAnalyzing] = useState(false)
    const [analysisError, setAnalysisError] = useState('')

    const dialogRef = useRef<HTMLDialogElement>(null)
    const fileInput = useRef<HTMLInputElement>(null)
    const analysisController = useRef<AbortController | null>(null)

    useEffect(() => {
        const dialog = dialogRef.current
        dialog?.showModal()
        return () => dialog?.close()
    }, [])

    useEffect(() => {
        if (isEdit) return
        const controller = new AbortController()

        void getCurrentUser(accessToken, controller.signal)
            .then(user => setUserId(user.id))
            .catch(error => {
                if (controller.signal.aborted) return
                if (error instanceof ApiError && error.status === 401) onUnauthorized()
                else setError('Не вдалося визначити користувача.')
            })

        return () => controller.abort()
    }, [accessToken, isEdit, onUnauthorized])

    useEffect(() => () => analysisController.current?.abort(), [])

    useEffect(() => {
        if (!photoPreview) return
        return () => URL.revokeObjectURL(photoPreview)
    }, [photoPreview])

    async function handlePhoto(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return

        analysisController.current?.abort()
        const controller = new AbortController()
        analysisController.current = controller

        setPhotoPreview(URL.createObjectURL(file))
        setAnalysis(null)
        setAnalysisError('')
        setAnalyzing(true)

        try {
            const result = await analyzeBookCondition(accessToken, file, controller.signal)
            if (result.overallCondition === 'UNKNOWN') {
                setAnalysisError('Не вдалося оцінити стан за цим фото. Спробуйте інше, чіткіше.')
            } else {
                setAnalysis(result)
            }
        } catch (error) {
            if (controller.signal.aborted) return
            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
            } else {
                setAnalysisError(error instanceof ApiError ? error.message : 'Не вдалося проаналізувати фото.')
            }
        } finally {
            if (!controller.signal.aborted) setAnalyzing(false)
        }
    }

    function insertAnalysis() {
        if (!analysis) return
        const text = formatAnalysis(analysis)
        setDescription(current => {
            const next = current.trim() ? `${current.trim()}\n\n${text}` : text
            return next.slice(0, DESCRIPTION_LIMIT)
        })
    }

    const canSubmit = (isEdit || userId !== null)
        && title.trim() !== ''
        && description.trim() !== ''
        && evidenceUrl.trim() !== ''
        && !isSubmitting

    async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!canSubmit) return

        setSubmitting(true)
        setError('')

        const details = {
            title: title.trim(),
            type,
            description: description.trim(),
            evidenceUrl: evidenceUrl.trim(),
        }

        try {
            const saved = report
                ? await updateReport(accessToken, report.id, details)
                : await createLoanReport(accessToken, loan.id, {...details, reporterId: userId!})
            onSubmitted(saved)
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
            } else if (error instanceof ApiError && error.status === 422) {
                setError('Модератор уже взяв скаргу до розгляду, тому змінити її не можна.')
            } else if (error instanceof ApiError && error.status === 409) {
                setError('Ви вже маєте активну скаргу на цю позику. Дочекайтеся рішення модератора.')
            } else {
                setError(error instanceof ApiError ? error.message : 'Не вдалося надіслати скаргу.')
            }
        } finally {
            setSubmitting(false)
        }
    }

    return (
        <dialog
            ref={dialogRef}
            className="report-modal"
            aria-labelledby="report-modal-title"
            onCancel={event => {
                event.preventDefault()
                if (!isSubmitting) onClose()
            }}
        >
            <header className="report-modal-header">
                <div>
                    <h2 id="report-modal-title">{isEdit ? 'Редагувати скаргу' : 'Поскаржитися'}</h2>
                    <p>
                        {isEdit
                            ? 'Змінити скаргу можна, доки модератор не взяв її до розгляду'
                            : 'Модератор розгляне скаргу й повідомить про рішення'}
                    </p>
                </div>

                <button
                    type="button"
                    className="report-modal-close"
                    aria-label="Закрити"
                    disabled={isSubmitting}
                    onClick={onClose}
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                         strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                        <path d="M6 6l12 12M18 6 6 18"/>
                    </svg>
                </button>
            </header>

            <div className="report-modal-loan">
                <h3>{loan.bookTitle}</h3>
                <p>Скарга на: {loan.personName}</p>
            </div>

            <form className="report-modal-form" onSubmit={handleSubmit} noValidate>
                <div className="report-field">
                    <label className="report-field-label" htmlFor="report-type">Тип</label>
                    <select
                        id="report-type"
                        className="report-input"
                        value={type}
                        disabled={isSubmitting}
                        onChange={event => setType(event.target.value as ReportType)}
                    >
                        {reportTypes.map(value => (
                            <option key={value} value={value}>{reportTypeLabels[value]}</option>
                        ))}
                    </select>
                </div>

                {type === 'DAMAGED_BOOK' && (
                    <section className="report-ai" aria-labelledby="report-ai-title">
                        <div className="report-ai-header">
                            <div>
                                <h4 id="report-ai-title">Аналіз фото</h4>
                                <p>ШІ оцінить стан книги й знайде видимі пошкодження</p>
                            </div>
                            <button
                                type="button"
                                className="report-ai-button"
                                disabled={isAnalyzing || isSubmitting}
                                onClick={() => fileInput.current?.click()}>
                                <span aria-hidden="true">✦</span>
                                {isAnalyzing ? 'Аналізуємо…' : photoPreview ? 'Інше фото' : 'Вибрати фото'}
                            </button>
                            <input
                                ref={fileInput}
                                type="file"
                                accept="image/jpeg,image/png"
                                hidden
                                onChange={event => void handlePhoto(event)}
                            />
                        </div>

                        {photoPreview && (
                            <div className="report-ai-body" aria-busy={isAnalyzing}>
                                <img className="report-ai-photo" src={photoPreview} alt="Фото книги для аналізу"/>

                                <div className="report-ai-result" role="status">
                                    {isAnalyzing && <p className="report-field-hint">Це може зайняти до хвилини…</p>}

                                    {analysisError && <p className="report-error">{analysisError}</p>}

                                    {analysis && (
                                        <>
                                            <p>
                                                <span className="report-ai-condition">{analysis.overallCondition}</span>
                                                {analysis.summary}
                                            </p>

                                            {analysis.damages.length > 0 ? (
                                                <ul className="report-ai-damages">
                                                    {analysis.damages.map((damage, index) => (
                                                        <li key={index}>
                                                            <strong>{damage.type}</strong> · {damage.severity}
                                                            <span>{damage.description}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            ) : (
                                                <p className="report-field-hint">Видимих пошкоджень не знайдено.</p>
                                            )}

                                            <button
                                                type="button"
                                                className="report-link-button"
                                                disabled={isSubmitting}
                                                onClick={insertAnalysis}
                                            >
                                                Додати в опис
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        )}
                    </section>
                )}

                <div className="report-field">
                    <label className="report-field-label" htmlFor="report-title">Заголовок</label>
                    <input
                        id="report-title"
                        className="report-input"
                        maxLength={255}
                        placeholder="Коротко про проблему"
                        value={title}
                        disabled={isSubmitting}
                        onChange={event => setTitle(event.target.value)}
                    />
                </div>

                <div className="report-field">
                    <label className="report-field-label" htmlFor="report-description">Опис</label>
                    <textarea
                        id="report-description"
                        className="report-input report-textarea"
                        rows={4}
                        maxLength={DESCRIPTION_LIMIT}
                        placeholder="Що сталося?"
                        value={description}
                        disabled={isSubmitting}
                        onChange={event => setDescription(event.target.value)}
                    />
                </div>

                <div className="report-field">
                    <label className="report-field-label" htmlFor="report-evidence">Посилання на доказ</label>
                    <input
                        id="report-evidence"
                        className="report-input"
                        type="url"
                        placeholder="https://…"
                        value={evidenceUrl}
                        disabled={isSubmitting}
                        onChange={event => setEvidenceUrl(event.target.value)}
                    />
                    <span className="report-field-hint">Фото стану книги або скріншот переписки</span>
                </div>

                {error && <p className="report-error" role="alert">{error}</p>}

                <footer className="report-modal-actions">
                    <button type="button" className="report-secondary-button" disabled={isSubmitting} onClick={onClose}>
                        Скасувати
                    </button>
                    <button type="submit" className="report-primary-button" disabled={!canSubmit}>
                        {isSubmitting ? 'Збереження…' : isEdit ? 'Зберегти зміни' : 'Надіслати скаргу'}
                    </button>
                </footer>
            </form>
        </dialog>
    )
}