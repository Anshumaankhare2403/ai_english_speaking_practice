import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, Lightbulb } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsReport } from '@/shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { speakmate } from '@/lib/speakmateClient';

export function LearningProgressPage() {
  const navigate = useNavigate();
  const [range, setRange] = useState<7 | 30>(7);
  const [report, setReport] = useState<AnalyticsReport | null>(null);

  useEffect(() => {
    void speakmate.dashboard.getAnalytics(range).then(setReport);
  }, [range]);

  if (!report) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[var(--text-muted)]">
        Calculating analytics from your learning records...
      </div>
    );
  }

  return (
    <div className="space-y-6" data-testid="progress-page">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Learning Progress & Adaptive Curriculum</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Every metric below is computed strictly from your recorded sessions, exercises, and reviews
          </p>
        </div>

        <div className="flex gap-2">
          <Button
            size="sm"
            variant={range === 7 ? 'default' : 'outline'}
            onClick={() => setRange(7)}
          >
            Last 7 Days
          </Button>
          <Button
            size="sm"
            variant={range === 30 ? 'default' : 'outline'}
            onClick={() => setRange(30)}
          >
            Last 30 Days
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Speaking ({range}d)</CardDescription>
            <CardTitle className="text-2xl">{report.totalSpeakingMinutes} min</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            {report.completedConversations} of {report.totalConversations} sessions completed
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Grammar Accuracy</CardDescription>
            <CardTitle className="text-2xl">
              {report.averageGrammarAccuracy !== null ? `${report.averageGrammarAccuracy}%` : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            {report.averageGrammarAccuracy !== null
              ? 'Based on checked sentences & exercises'
              : 'No grammar checks recorded yet'}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Vocabulary Growth</CardDescription>
            <CardTitle className="text-2xl">{report.vocabularyMastered} mastered</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            {report.vocabularyLearning} in active spaced-repetition review
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription>Pronunciation Word Match</CardDescription>
            <CardTitle className="text-2xl">
              {report.pronunciationAverageWordMatch !== null
                ? `${report.pronunciationAverageWordMatch}%`
                : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            Across {report.pronunciationSessionsCount} pronunciation attempts
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Speaking Duration Trend</CardTitle>
            <CardDescription>Daily speaking minutes over the selected window</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={report.dailySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="speakingMinutes"
                  name="Speaking Minutes"
                  stroke="#9b9891"
                  fill="#9b9891"
                  fillOpacity={0.22}
                />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Common Grammatical Mistakes</CardTitle>
            <CardDescription>Categories requiring extra practice</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {report.mistakeBreakdown.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                No grammar mistakes logged yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={report.mistakeBreakdown}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      borderColor: 'rgba(148,163,184,0.2)',
                      borderRadius: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Occurrences" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Personalized Recommendations */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Lightbulb className="h-4 w-4 text-amber-400" />
            <span>Personalized Recommendations</span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {report.recommendations.map((rec, idx) => (
            <div
              key={idx}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3 text-sm text-[var(--text-secondary)]"
            >
              {rec}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* 8-Week Adaptive Curriculum */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-sky-400" />
            <span>8-Week Adaptive English Curriculum</span>
          </CardTitle>
          <CardDescription>
            Jump into any topic anytime — SpeakMate AI highlights the best next module for your progress
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {report.curriculum.map((week) => (
            <div
              key={week.week}
              className={`rounded-2xl border p-4 space-y-3 ${
                week.isRecommendedNext
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)]/8'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-card-elevated)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold">{week.title}</span>
                    {week.isRecommendedNext && <Badge variant="default">Recommended Next</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--text-muted)]">{week.focus}</p>
                </div>
                <Badge variant="muted">{week.recommendedLevel}</Badge>
              </div>

              <Progress value={week.progressPercent} />

              <div className="space-y-2">
                {week.topics.map((topic) => (
                  <div
                    key={topic.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[var(--bg-card)] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 ${
                          topic.completed ? 'text-emerald-400' : 'text-[var(--text-muted)]'
                        }`}
                      />
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">{topic.title}</div>
                        <div className="text-[11px] text-[var(--text-muted)]">
                          {topic.description}
                        </div>
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => navigate(topic.practiceRoute)}
                    >
                      Practice <ArrowRight className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
