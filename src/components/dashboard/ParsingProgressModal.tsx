import { Modal, Progress, Steps, Tag, Alert, Button } from 'antd'
import {
  RobotOutlined,
  SafetyCertificateOutlined,
  FileTextOutlined,
  LoadingOutlined,
  CheckCircleFilled,
} from '@ant-design/icons'

export interface ParsingProgressState {
  isOpen: boolean
  mode: 'ai' | 'local'
  fileName: string
  currentStep: number // 1 to 4
  stepText: string
  percent: number
  error?: string
}

interface ParsingProgressModalProps {
  state: ParsingProgressState
  onClose?: () => void
}

export function ParsingProgressModal({ state, onClose }: ParsingProgressModalProps) {
  if (!state.isOpen) return null

  const isAI = state.mode === 'ai'

  const aiSteps = [
    { title: 'Document Structure', description: 'Parsing PDF typography and layout' },
    { title: 'Payload Preparation', description: 'Extracting text coordinates and blocks' },
    { title: 'Gemini 3.6 Flash Analysis', description: 'Classifying experience, skills, and projects' },
    { title: 'ATS Schema Output', description: 'Building standardized JSON resume schema' },
  ]

  const localSteps = [
    { title: 'PDF Extraction', description: 'Extracting document pages & text stream' },
    { title: 'Column Layout Graphing', description: 'Detecting boundaries and dividers' },
    { title: 'Text Classification', description: 'Categorizing headings and content' },
    { title: 'Resume Model Builder', description: 'Finalizing local structured content' },
  ]

  const stepItems = (isAI ? aiSteps : localSteps).map((step, idx) => {
    const stepNum = idx + 1
    const isDone = state.currentStep > stepNum || state.percent === 100
    const isCurrent = state.currentStep === stepNum && state.percent < 100

    return {
      title: step.title,
      description: step.description,
      status: (isDone ? 'finish' : isCurrent ? 'process' : 'wait') as 'finish' | 'process' | 'wait',
      icon: isCurrent ? <LoadingOutlined /> : isDone ? <CheckCircleFilled className="text-primary" /> : undefined,
    }
  })

  return (
    <Modal
      open={state.isOpen}
      onCancel={onClose}
      footer={null}
      closable={!!onClose}
      width={480}
      centered
      title={
        <div className="flex items-center gap-2">
          <span>{state.error ? 'Parsing Interrupted' : isAI ? 'AI Resume Parser' : 'Local PDF Parser'}</span>
          <Tag color={isAI ? 'blue' : 'green'} icon={isAI ? <RobotOutlined /> : <SafetyCertificateOutlined />}>
            {isAI ? 'Gemini 3.6 Flash' : 'On-Device Private'}
          </Tag>
        </div>
      }
    >
      <div className="space-y-4 pt-2">
        {/* File Name Header */}
        <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2 text-xs">
          <FileTextOutlined className="text-primary text-sm" />
          <span className="truncate font-medium text-foreground">
            {state.fileName || 'Resume Document'}
          </span>
        </div>

        {/* Error State */}
        {state.error ? (
          <Alert
            message="Parsing Error"
            description={
              <div className="space-y-3 pt-1">
                <p>{state.error}</p>
                {onClose && (
                  <Button size="small" onClick={onClose}>
                    Close and Try Another Method
                  </Button>
                )}
              </div>
            }
            type="error"
            showIcon
          />
        ) : (
          <>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span className="font-medium text-foreground">{state.stepText}</span>
                <span className="font-semibold text-primary">{Math.round(state.percent)}%</span>
              </div>
              <Progress percent={Math.round(state.percent)} showInfo={false} size="small" status="active" />
            </div>

            <div className="pt-2">
              <Steps
                direction="vertical"
                size="small"
                current={state.currentStep - 1}
                items={stepItems}
              />
            </div>

            <div className="flex items-center justify-center gap-1.5 pt-2 text-[11px] text-muted-foreground border-t border-border">
              <SafetyCertificateOutlined className="text-emerald-500" />
              <span>
                {isAI ? 'Processed securely via Gemini 3.6 Flash' : '100% On-Device Private Parsing (No Cloud)'}
              </span>
            </div>
          </>
        )}
      </div>
    </Modal>
  )
}


