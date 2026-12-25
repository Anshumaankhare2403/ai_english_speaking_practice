import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Trophy } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { DailyChallengeItem } from '@/shared/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { speakmate } from '@/lib/speakmateClient';
import { useAppStore } from '@/store/useAppStore';

export function DailyChallengesPage() {
  const navigate = useNavigate();
  const { dashboard } = useAppStore();
  const [challenges, setChallenges] = useState<DailyChallengeItem[]>([]);

  useEffect(() => {
    void speakmate.dashboard.getDailyChallenges().then(setChallenges);
  }, []);

  const completedCount = challenges.filter((c) => c.completed).length;
  const earnedXp = challenges
    .filter((c) => c.completed)
    .reduce((sum, c) => sum + c.xpReward, 0);

  return (
    <div className="space-y-6" data-testid="challenges-page">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">Daily Challenges</h1>
          <p className="text-xs text-[var(--text-muted)]">
            Complete practical daily speaking, vocabulary, grammar, and interview tasks
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Badge variant="emerald">
            <Flame className="h-3.5 w-3.5" />
            <span>{dashboard?.streak.currentStreak ?? 0} Day Streak</span>
          </Badge>
          <Badge variant="default">
            <Trophy className="h-3.5 w-3.5" />
            <span>{earnedXp} XP Earned Today</span>
          </Badge>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            Today&apos;s Progress: {completedCount} / {challenges.length} Challenges Complete
          </CardTitle>
          <CardDescription>
            Challenges update automatically as you finish activities across SpeakMate AI
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Progress
            value={
              challenges.length > 0 ? Math.round((completedCount / challenges.length) * 100) : 0
            }
          />
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {challenges.map((c) => {
          const pct = Math.min(100, Math.round((c.currentValue / Math.max(1, c.targetValue)) * 100));
          return (
            <Card
              key={c.id}
              className={
                c.completed
                  ? 'border-emerald-500/40 bg-emerald-500/5'
                  : undefined
              }
            >
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <Badge variant={c.completed ? 'emerald' : 'muted'}>
                    {c.completed ? 'Completed' : `+${c.xpReward} XP`}
                  </Badge>
                  {c.completed && <CheckCircle2 className="h-5 w-5 text-emerald-400" />}
                </div>
                <CardTitle className="mt-2 text-base">{c.title}</CardTitle>
                <CardDescription>{c.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                  <span>Progress</span>
                  <span className="font-medium text-[var(--text-primary)]">{c.metricLabel}</span>
                </div>
                <Progress value={pct} />
                <Button
                  size="sm"
                  variant={c.completed ? 'outline' : 'default'}
                  className="w-full"
                  onClick={() => navigate(c.route)}
                >
                  <span>{c.completed ? 'Practice Again' : 'Start Activity'}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
