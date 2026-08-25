import { useEffect, useMemo, useRef, useState } from 'react'
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Target,
  FileText,
  PenLine,
  Sparkles,
} from 'lucide-react'
import { Progress, Tag, Card, Switch, Input, Button } from 'antd'
import type { ResumeDocument } from '@/core/types/document'
import { analyzeResume, type CheckStatus } from '@/features/ats/ats'
import { analyzeWriting, type WritingSeverity } from '@/features/writing/writing'
import { AtsSimulator } from './AtsSimulator'
import { SemanticMatchCard } from './SemanticMatch'
import { useEditorPreviewSettings, useEditorTab, useResumeDoc, useResumeUpdaters } from '@/hooks'
import { cn } from '@/shared/utils'

const STATUS_ICON = { pass: CheckCircle2, warn: AlertTriangle, fail: XCircle }
const STATUS_COLOR: Record<CheckStatus, string> = {
  pass: 'text-emerald-500',
  warn: 'text-amber-500',
  fail: 'text-rose-500',
}

function scoreColor(n: number): 'success' | 'normal' | 'exception' {
  if (n >= 80) return 'success'
  if (n >= 60) return 'normal'
  return 'exception'
}

function ScoreRing({ value, label }: { value: number; label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center shrink-0">
      <Progress
        type="circle"
        percent={value}
        size={76}
        status={scoreColor(value)}
        strokeWidth={8}
        format={(percent) => (
          <div className="flex flex-col items-center">
            <span className="text-lg font-bold tabular-nums">{percent}</span>
            {label && <span className="text-[9px] text-muted-foreground font-normal">{label}</span>}
          </div>
        )}
      />
    </div>
  )
}

const WSEV_COLOR: Record<WritingSeverity, string> = {
  strong: 'text-emerald-600',
  suggestion: 'text-indigo-600',
  warning: 'text-amber-600',
}

function SkimCard() {
  const { skimView, setSkimView } = useEditorPreviewSettings()
  const { setLeftOpen } = useEditorTab()
  return (
    <Card size="small" className="border-border shadow-2xs">
      <div className="flex items-center gap-3">
        <span
          className="h-2.5 w-8 shrink-0 rounded-full"
          style={{
            background:
              'linear-gradient(90deg, rgba(245,158,11,0.35), rgba(220,38,38,0.65))',
          }}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-foreground">Recruiter skim heat</p>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Highlights fixation points for a ~7-second first recruiter scan.
          </p>
        </div>
        <Switch
          size="small"
          checked={skimView}
          onChange={(checked) => {
            setSkimView(checked)
            if (checked && window.innerWidth < 768)
              setLeftOpen(false)
          }}
        />
      </div>
    </Card>
  )
}

function WritingCard({ doc }: { doc: ResumeDocument }) {
  const report = useMemo(() => analyzeWriting(doc), [doc])
  const [openAll, setOpenAll] = useState(false)
  if (report.bulletCount === 0) return null

  const worthShowing = report.issues.filter(
    (b) => b.issues.some((i) => i.kind !== 'no-metric') || b.issues.length >= 2
  )
  const shown = openAll ? worthShowing : worthShowing.slice(0, 4)

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PenLine className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
            Writing strength
          </h3>
        </div>
        <Tag color="purple" icon={<Sparkles className="h-3 w-3 inline mr-1" />} className="m-0 text-[10px]">
          on-device
        </Tag>
      </div>

      <Card size="small" className="border-border shadow-2xs">
        <div className="flex items-center gap-4">
          <ScoreRing value={report.score} label="writing" />
          <div className="flex-1 text-xs">
            <p className="font-semibold text-foreground">
              {report.score >= 85
                ? 'Sharp — recruiter-ready'
                : report.score >= 65
                ? 'Good — a few tweaks'
                : 'Punch it up'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {report.cleanCount}/{report.bulletCount} bullets clean
              {report.totals['no-metric']
                ? ` · ${report.totals['no-metric']} missing a metric`
                : ''}
              {report.totals['weak-opener']
                ? ` · ${report.totals['weak-opener']} weak opener${
                    report.totals['weak-opener'] > 1 ? 's' : ''
                  }`
                : ''}
            </p>
          </div>
        </div>
      </Card>

      {worthShowing.length === 0 ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3 text-xs text-emerald-800">
          Every bullet reads clean — strong action verbs, active voice, and concrete detail.
        </div>
      ) : (
        <>
          <div className="space-y-2">
            {shown.map((b, bi) => (
              <div
                key={bi}
                className="rounded-lg border border-border bg-surface p-3 text-xs space-y-1.5"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {b.section} <span className="normal-case opacity-70">· {b.where}</span>
                </p>
                <p className="line-clamp-2 italic text-foreground/80">&ldquo;{b.text}&rdquo;</p>
                <ul className="space-y-1 pt-1">
                  {b.issues.map((i, ii) => (
                    <li key={ii} className="flex gap-1.5 text-[11px]">
                      <span
                        className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                          i.severity === 'warning' ? 'bg-amber-500' : 'bg-primary'
                        }`}
                      />
                      <span className="min-w-0">
                        <span className={WSEV_COLOR[i.severity]}>{i.message}</span>
                        {i.suggestion && (
                          <span className="text-muted-foreground"> Try: {i.suggestion}.</span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          {worthShowing.length > 4 && (
            <Button
              type="dashed"
              block
              size="small"
              onClick={() => setOpenAll((o) => !o)}
            >
              {openAll ? 'Show fewer' : `Show all ${worthShowing.length} bullets with tips`}
            </Button>
          )}
        </>
      )}
    </div>
  )
}

export function AtsPanel({ doc }: { doc: ResumeDocument }) {
  const { doc: resumeDoc } = useResumeDoc()
  const { setJobDescription: setJd } = useResumeUpdaters()
  const [jdLocal, setJdLocal] = useState(doc.jobDescription ?? '')

  useEffect(() => {
    const id = setTimeout(() => {
      if (jdLocal !== (doc.jobDescription ?? '')) setJd(jdLocal)
    }, 450)
    return () => clearTimeout(id)
  }, [jdLocal, doc.jobDescription, setJd])

  const jdRef = useRef(jdLocal)
  jdRef.current = jdLocal
  const committedRef = useRef(doc.jobDescription ?? '')
  committedRef.current = resumeDoc?.jobDescription ?? ''

  useEffect(
    () => () => {
      if (jdRef.current !== committedRef.current) {
        setJd(jdRef.current)
      }
    },
    [setJd]
  )

  const report = useMemo(() => analyzeResume(doc), [doc])

  return (
    <div className="space-y-4">
      {/* ATS score header */}
      <Card size="small" className="border-border shadow-2xs">
        <div className="flex items-center gap-4">
          <ScoreRing value={report.score} label="ATS score" />
          <div className="flex-1 text-xs">
            <p className="font-bold text-sm text-foreground">
              {report.score >= 80
                ? 'Strong — ATS-ready'
                : report.score >= 60
                ? 'Good, a few fixes'
                : 'Needs work'}
            </p>
            <p className="mt-1 flex items-center gap-2 text-muted-foreground">
              <FileText className="h-3.5 w-3.5" />
              <span>
                {report.wordCount} words · ~{report.pages} page
                {report.pages > 1 ? 's' : ''}
              </span>
            </p>
            <p className="mt-0.5 text-muted-foreground">
              {report.quantifiedCount}/{report.bulletCount} bullets quantified
            </p>
          </div>
        </div>
      </Card>

      <AtsSimulator doc={doc} />

      <SkimCard />

      {/* Check list */}
      <div className="space-y-2">
        {report.checks.map((c) => {
          const Icon = STATUS_ICON[c.status]
          return (
            <div
              key={c.id}
              className="flex gap-2.5 rounded-lg border border-border bg-surface p-2.5"
            >
              <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', STATUS_COLOR[c.status])} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-foreground">{c.label}</p>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {c.detail}
                </p>
              </div>
            </div>
          )
        })}
      </div>

      <WritingCard doc={doc} />

      {/* Job Description tailoring */}
      <div className="space-y-3 pt-2 border-t border-border">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-primary" />
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            Tailor to a job
          </h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Paste a target job description below to check keyword matches & missing skills.
        </p>

        <Input.TextArea
          rows={5}
          placeholder="Paste job description here..."
          value={jdLocal}
          onChange={(e) => setJdLocal(e.target.value)}
          onBlur={() => {
            if (jdLocal !== (doc.jobDescription ?? '')) setJd(jdLocal)
          }}
          className="text-xs rounded-lg"
        />

        <SemanticMatchCard doc={doc} jd={jdLocal} />

        {report.jd && report.jd.keywords.length > 0 && (
          <div className="space-y-3">
            <Card size="small" className="border-border">
              <div className="flex items-center gap-4">
                <ScoreRing value={report.jd.matchRate} label="JD match" />
                <div className="text-xs">
                  <p className="font-bold text-foreground">
                    {report.jd.matched.length}/{report.jd.keywords.length} keywords matched
                  </p>
                  <p className="mt-1 text-muted-foreground">
                    Found in your resume vs extracted from job posting.
                  </p>
                </div>
              </div>
            </Card>

            {report.jd.missing.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-amber-600">
                  Missing keywords ({report.jd.missing.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {report.jd.missing.map((k) => (
                    <Tag color="warning" key={k} className="m-0 text-[11px] font-medium">
                      {k}
                    </Tag>
                  ))}
                </div>
              </div>
            )}

            {report.jd.matched.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-emerald-600">
                  Matched keywords ({report.jd.matched.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {report.jd.matched.map((k) => (
                    <Tag color="success" key={k} className="m-0 text-[11px] font-medium">
                      {k}
                    </Tag>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
