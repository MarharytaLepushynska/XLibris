
import './BookCoverPlaceholder.css'

type Palette = 'latte' | 'sage' | 'rose' | 'espresso'

type BookCoverPlaceholderProps = {
    bookId: string
    title: string
    palette: Palette
}

function stableVariant(bookId: string): number {
    let hash = 0

    for (let index = 0; index < bookId.length; index++) {
        hash = (hash * 31 + bookId.charCodeAt(index)) | 0
    }

    return Math.abs(hash) % 8
}

function CoverArtwork({variant}: {variant: number}) {
    switch (variant) {
        case 0:
            return <>
                <circle cx="91" cy="38" r="43"/>
                <path d="M0 112 Q42 70 84 112 T168 112 V180 H0Z"/>
                <path className="cover-cutout" d="M0 139 Q42 97 84 139 T168 139"/>
            </>
        case 1:
            return <>
                <rect x="18" y="20" width="90" height="90" rx="45"/>
                <path d="M68 0 H168 V180 H68Z"/>
                <path className="cover-cutout" d="M91 0 V180"/>
            </>
        case 2:
            return <>
                <path d="M0 0 H168 V70 L0 150Z"/>
                <circle cx="112" cy="118" r="48"/>
                <path className="cover-cutout" d="M0 160 L168 75"/>
            </>
        case 3:
            return <>
                <rect x="16" y="20" width="136" height="136"/>
                <rect className="cover-cutout-fill" x="43" y="47" width="82" height="82"/>
                <circle cx="84" cy="88" r="26"/>
            </>
        case 4:
            return <>
                <path d="M0 0 H168 V180 H0Z"/>
                <path className="cover-cutout-fill" d="M0 0 L168 90 L0 180Z"/>
                <circle cx="112" cy="90" r="36"/>
            </>
        case 5:
            return <>
                <circle cx="84" cy="90" r="65"/>
                <circle className="cover-cutout-fill" cx="84" cy="90" r="37"/>
                <path d="M0 0 H42 V180 H0Z"/>
            </>
        case 6:
            return <>
                <path d="M0 30 L84 0 L168 30 V150 L84 180 L0 150Z"/>
                <path className="cover-cutout-fill" d="M84 35 L130 55 V125 L84 145 L38 125 V55Z"/>
                <path d="M84 35 V145"/>
            </>
        default:
            return <>
                <path d="M0 0 H168 V180 H0Z"/>
                <path className="cover-cutout-fill" d="M0 0 H84 V180 H0Z"/>
                <path d="M84 0 V180 M0 90 H168"/>
                <circle cx="84" cy="90" r="31"/>
            </>
    }
}

export function BookCoverPlaceholder({
                                         bookId,
                                         title,
                                         palette,
                                     }: BookCoverPlaceholderProps) {
    const variant = stableVariant(bookId)

    return (
        <div
            className={`book-cover book-cover--${palette}`}
            aria-label={`Декоративна обкладинка книги «${title}»`}
            role="img"
        >
            <svg
                className={`book-cover-art book-cover-art--${variant}`}
                viewBox="0 0 168 180"
                aria-hidden="true"
            >
                <CoverArtwork variant={variant}/>
            </svg>
        </div>
    )
}
