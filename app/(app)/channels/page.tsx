'use client';

import { Authenticated, Unauthenticated } from 'convex/react';
import { useMutation, useQuery, useAction } from 'convex/react';
import { api } from '@/convex/_generated/api';
import { useState } from 'react';
import { Button } from '@/lib/ui/button';
import { Input } from '@/lib/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/lib/ui/select';
import { SiThreads, SiBluesky } from 'react-icons/si';
import { Trash2, Pencil, Check, X } from 'lucide-react';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/lib/ui/alert-dialog';
import { Id } from '@/convex/_generated/dataModel';

export default function ChannelsPage() {
    return (
        <>
            <Authenticated>
                <ChannelsContent />
            </Authenticated>
            <Unauthenticated>
                <div className="flex flex-col gap-8 w-96 mx-auto mt-8">
                    <p>Please sign in to manage channels.</p>
                </div>
            </Unauthenticated>
        </>
    );
}

function ChannelsContent() {
    const channels = useQuery(api.channels.list);
    const createChannel = useMutation(api.channels.create);
    const removeChannel = useAction(api.channels.remove);
    const updateChannel = useAction(api.channels.update);
    const [platform, setPlatform] = useState<'threads' | 'bluesky'>('threads');
    const [handle, setHandle] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [channelToDelete, setChannelToDelete] = useState<Id<'channels'> | null>(null);
    const [editingChannelId, setEditingChannelId] = useState<Id<'channels'> | null>(null);
    const [editingHandle, setEditingHandle] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!handle.trim()) {
            return;
        }

        setIsSubmitting(true);
        try {
            // Handles are stored cleanly without @ symbol
            const cleanHandle = handle.trim().replace(/^@/, '');
            await createChannel({
                platform,
                handle: cleanHandle,
            });
            setHandle('');
            setPlatform('threads');
        } catch (error) {
            console.error('Failed to create channel:', error);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!channelToDelete) return;
        try {
            await removeChannel({ channelId: channelToDelete });
            setChannelToDelete(null);
        } catch (error) {
            console.error('Failed to delete channel:', error);
        }
    };

    const handleStartEdit = (channelId: Id<'channels'>, currentHandle: string) => {
        setEditingChannelId(channelId);
        setEditingHandle(currentHandle);
    };

    const handleCancelEdit = () => {
        setEditingChannelId(null);
        setEditingHandle('');
    };

    const handleSaveEdit = async () => {
        if (!editingChannelId || !editingHandle.trim()) return;
        try {
            const cleanHandle = editingHandle.trim().replace(/^@/, '');
            await updateChannel({
                channelId: editingChannelId,
                handle: cleanHandle,
            });
            setEditingChannelId(null);
            setEditingHandle('');
        } catch (error) {
            console.error('Failed to update channel:', error);
        }
    };

    const getProfileUrl = (platform: 'threads' | 'bluesky', handle: string): string => {
        // Handles are stored cleanly without @ symbol in the database
        if (platform === 'threads') {
            return `https://www.threads.net/@${handle}`;
        } else {
            return `https://bsky.app/profile/${handle}`;
        }
    };

    const getProfileUrlParts = (platform: 'threads' | 'bluesky', handle: string) => {
        // Handles are stored cleanly without @ symbol in the database
        if (platform === 'threads') {
            return {
                prefix: 'https://www.threads.net/@',
                handle: handle,
            };
        } else {
            return {
                prefix: 'https://bsky.app/profile/',
                handle: handle,
            };
        }
    };

    const pageTitle = channels === undefined
        ? 'Channels'
        : channels.length === 0
            ? 'Add Your First Channel'
            : 'Channels';

    return (
        <div className="container mx-auto max-w-4xl px-4 py-8">
            <h1 className="text-3xl font-bold mb-8">{pageTitle}</h1>

            {/* Channels List */}
            {channels && channels.length > 0 && (
                <div className="mb-8">
                    <div className="space-y-2">
                        {channels.map((channel) => {
                            const profileUrl = getProfileUrl(channel.platform, channel.handle);
                            const urlParts = getProfileUrlParts(channel.platform, channel.handle);
                            const Icon = channel.platform === 'threads' ? SiThreads : SiBluesky;
                            return (
                                <div
                                    key={channel._id}
                                    className="p-4 border rounded-lg bg-card flex items-center gap-3"
                                >
                                    <Icon className="size-5 shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <div className="font-medium capitalize">{channel.platform}</div>
                                        {editingChannelId === channel._id ? (
                                            <div className="flex items-center gap-2 mt-1">
                                                <span className="text-sm text-muted-foreground">{urlParts.prefix}</span>
                                                <Input
                                                    type="text"
                                                    value={editingHandle}
                                                    onChange={(e) => setEditingHandle(e.target.value)}
                                                    className="flex-1 h-8 text-sm"
                                                    autoFocus
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            handleSaveEdit();
                                                        } else if (e.key === 'Escape') {
                                                            handleCancelEdit();
                                                        }
                                                    }}
                                                />
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={handleSaveEdit}
                                                    className="h-8 w-8"
                                                    disabled={!editingHandle.trim()}
                                                >
                                                    <Check className="size-4" />
                                                </Button>
                                                <Button
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={handleCancelEdit}
                                                    className="h-8 w-8"
                                                >
                                                    <X className="size-4" />
                                                </Button>
                                            </div>
                                        ) : (
                                            <a
                                                href={profileUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-sm hover:underline break-all"
                                            >
                                                <span className="text-muted-foreground">{urlParts.prefix}</span>
                                                <span className="text-foreground">{urlParts.handle}</span>
                                            </a>
                                        )}
                                    </div>
                                    {editingChannelId !== channel._id && (
                                        <>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => handleStartEdit(channel._id, channel.handle)}
                                                className="shrink-0"
                                            >
                                                <Pencil className="size-4" />
                                            </Button>
                                            <Button
                                                variant="ghost"
                                                size="icon"
                                                onClick={() => setChannelToDelete(channel._id)}
                                                className="shrink-0 text-destructive dark:text-destructive hover:text-destructive dark:hover:text-destructive hover:bg-destructive/10 dark:hover:bg-destructive/20"
                                            >
                                                <Trash2 className="size-4" />
                                            </Button>
                                        </>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Create Channel Form */}
            <div className="p-6 border rounded-lg bg-card">
                <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-4">
                    <Select
                        value={platform}
                        onValueChange={(value) => setPlatform(value as 'threads' | 'bluesky')}
                    >
                        <SelectTrigger className="w-full sm:w-auto">
                            <SelectValue placeholder="Select platform" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="threads">
                                <div className="flex items-center gap-2">
                                    <SiThreads className="size-4" />
                                    <span>Threads</span>
                                </div>
                            </SelectItem>
                            <SelectItem value="bluesky">
                                <div className="flex items-center gap-2">
                                    <SiBluesky className="size-4" />
                                    <span>Bluesky</span>
                                </div>
                            </SelectItem>
                        </SelectContent>
                    </Select>
                    <Input
                        type="text"
                        placeholder="e.g., @username"
                        value={handle}
                        onChange={(e) => setHandle(e.target.value)}
                        className="flex-1"
                        required
                    />
                    <Button type="submit" disabled={isSubmitting || !handle.trim()}>
                        {isSubmitting ? 'Adding...' : 'Add Channel'}
                    </Button>
                </form>
            </div>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={channelToDelete !== null} onOpenChange={(open) => !open && setChannelToDelete(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Channel</AlertDialogTitle>
                        <AlertDialogDescription>
                            Are you sure you want to delete this channel? This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
