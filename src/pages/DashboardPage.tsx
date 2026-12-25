import { useEffect } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  MessageSquare,
  Mic,
  Sparkles,
  Target,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SpeakMateDomeMark } from '@/components/brand/SpeakMateLogo';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { useAppStore } from '@/store/useAppStore';

export function DashboardPage() {
  const navigate = useNavigate();
  const { dashboard, refreshDashboard } = useAppStore();

  useEffect(() => {
    void refreshDashboard();
  }, [refreshDashboard]);

  if (!dashboard) {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-[var(--text-muted)]">
        Loading your learning workspace...
      </div>
    );
  }

  const { user, todayGoal, streak, stats, weeklyActivity, recentMistakes, recommendedExercise } =
    dashboard;

  const dailyGoalPct = Math.min(
    100,
    Math.round((todayGoal.completedMinutes / Math.max(1, todayGoal.targetMinutes)) * 100)
  );

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      {/* Hero Header */}
      <div className="flex flex-col justify-between gap-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-6 md:flex-row md:items-center">
        <div className="flex items-start gap-4">
          <div className="hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3 text-[var(--text-primary)] sm:block">
            <SpeakMateDomeMark sizePx={56} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="default">CEFR Level {user.level}</Badge>
              <Badge variant="emerald">
                <Flame className="h-3.5 w-3.5" /> {streak.currentStreak} day streak
              </Badge>
            </div>
            <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Welcome back, {user.name}
            </h1>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              Goal: {user.learningGoal}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button
            size="lg"
            variant="default"
            onClick={() => navigate('/speaking')}
            data-testid="dashboard-continue-btn"
          >
            <Mic className="h-5 w-5" />
            <span>
              {dashboard.activeConversation ? 'Continue Speaking Session' : 'Start Speaking Practice'}
            </span>
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Daily Goal & Key Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="sm:col-span-2 lg:col-span-1">
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Target className="h-3.5 w-3.5 text-sky-400" />
              Daily Goal
            </CardDescription>
            <CardTitle className="text-xl">
              {todayGoal.completedMinutes.toFixed(1)} / {todayGoal.targetMinutes} min
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Progress value={dailyGoalPct} />
            <div className="text-xs text-[var(--text-muted)]">
              {todayGoal.goalMet ? 'Daily goal achieved!' : `${dailyGoalPct}% completed today`}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              Today&apos;s Speaking
            </CardDescription>
            <CardTitle className="text-2xl" data-testid="metric-speaking-minutes">
              {stats.todaySpeakingMinutes.toFixed(1)}m
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            Active voice & chat minutes today
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <BookOpen className="h-3.5 w-3.5 text-emerald-400" />
              Words Learned
            </CardDescription>
            <CardTitle className="text-2xl" data-testid="metric-words-learned">
              {stats.wordsLearned}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            From {stats.totalVocabulary} catalog & saved words
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              Grammar Accuracy
            </CardDescription>
            <CardTitle className="text-2xl" data-testid="metric-grammar-accuracy">
              {stats.grammarAccuracy !== null ? `${stats.grammarAccuracy}%` : '—'}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            {stats.totalGrammarAttempts > 0
              ? `Across ${stats.totalGrammarAttempts} checked responses`
              : 'Complete a speaking or grammar check'}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardDescription className="flex items-center gap-1.5 text-xs">
              <MessageSquare className="h-3.5 w-3.5 text-sky-400" />
              Sessions
            </CardDescription>
            <CardTitle className="text-2xl" data-testid="metric-sessions-count">
              {stats.conversationSessions}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-[var(--text-muted)]">
            Longest streak: {streak.longestStreak} days
          </CardContent>
        </Card>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Weekly Speaking & Practice Activity</CardTitle>
            <CardDescription>
              Real recorded speaking minutes and corrected sentences over the last 7 days
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: 'rgba(148,163,184,0.2)',
                    borderRadius: '12px',
                    color: '#f8fafc',
                  }}
                />
                <Bar
                  dataKey="speakingMinutes"
                  name="Speaking (min)"
                  fill="currentColor"
                  className="text-[var(--text-primary)]"
                  radius={[6, 6, 0, 0]}
                />
                <Bar
                  dataKey="sentencesPracticed"
                  name="Sentences Practiced"
                  fill="#8c8980"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Daily Recommended Exercise */}
        <Card className="flex flex-col justify-between">
          <div>
            <CardHeader>
              <div className="flex items-center justify-between">
                <Badge variant="default">Recommended Today</Badge>
                <Badge variant="muted">{recommendedExercise.difficulty}</Badge>
              </div>
              <CardTitle className="mt-2">{recommendedExercise.title}</CardTitle>
              <CardDescription>{recommendedExercise.topic}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-[var(--text-secondary)]">
                {recommendedExercise.prompt}
              </p>
              <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3 text-sm">
                <div className="text-xs font-medium text-amber-400">Sentence to fix:</div>
                <div className="mt-1 text-[var(--text-primary)]">
                  &ldquo;{recommendedExercise.incorrectSentence}&rdquo;
                </div>
              </div>
            </CardContent>
          </div>
          <div className="p-5 pt-0">
            <Button
              className="w-full"
              variant="outline"
              onClick={() => navigate(`/grammar?topic=${encodeURIComponent(recommendedExercise.topic)}`)}
            >
              <Sparkles className="h-4 w-4 text-sky-400" />
              <span>Practice in Grammar Lab</span>
            </Button>
          </div>
        </Card>
      </div>

      {/* Recent Grammar Mistakes */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>Recent Grammar Mistakes to Eliminate</CardTitle>
            <CardDescription>
              SpeakMate AI tracks repeated errors from your conversations and exercises
            </CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={() => navigate('/grammar')}>
            Open Grammar Lab
          </Button>
        </CardHeader>
        <CardContent>
          {recentMistakes.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-sm text-[var(--text-muted)]">
              No grammar mistakes recorded yet. Start a conversation in AI Speaking Practice to receive gentle, personalized feedback!
            </div>
          ) : (
            <div className="space-y-2.5" data-testid="recent-mistakes-list">
              {recentMistakes.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card-elevated)] p-3.5 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="amber">{m.category}</Badge>
                      <span className="text-sm line-through text-rose-400">
                        {m.originalSentence}
                      </span>
                      <span className="text-xs text-[var(--text-muted)]">→</span>
                      <span className="text-sm font-semibold text-emerald-400">
                        {m.correctedSentence}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">{m.explanation}</p>
                  </div>
                  <Badge variant="muted">Seen {m.occurrences}x</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
