"""Bounded retry delays for intermittent services."""
class Backoff:
    def __init__(self):
        self.failures=0
        self.since=None
        self.next=0

    def fail(self,now):
        self.since=None
        self.next=now+(2,5,15,30)[min(3,self.failures)]
        self.failures+=1
        return self.next

    def success(self,now):
        if self.since is None:self.since=now
        if now-self.since>=60:self.failures=0
