import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { data: caller } = await supabase
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .single();

    if (!caller || caller.role !== 'librarian') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const admin = createAdminClient();

    const { data: target } = await admin
      .from('profiles')
      .select('id, role, full_name')
      .eq('id', id)
      .maybeSingle();

    if (!target) {
      return NextResponse.json({ error: 'Student not found' }, { status: 404 });
    }

    if (target.role !== 'student') {
      return NextResponse.json(
        { error: 'Only student accounts can be deleted here.' },
        { status: 400 }
      );
    }

    const { count: activeCount } = await admin
      .from('loans')
      .select('id', { count: 'exact', head: true })
      .eq('student_id', id)
      .is('returned_on', null);

    if ((activeCount ?? 0) > 0) {
      return NextResponse.json(
        {
          error:
            'Cannot delete this student because they currently have borrowed books. Please return all books first.',
        },
        { status: 409 }
      );
    }

    // Remove past returned borrow records (loan_events cascades automatically)
    const { error: clearLoansErr } = await admin
      .from('loans')
      .delete()
      .eq('student_id', id)
      .not('returned_on', 'is', null);

    if (clearLoansErr) {
      return NextResponse.json(
        { error: `Failed to clear returned borrow history: ${clearLoansErr.message}` },
        { status: 500 }
      );
    }

    const { error: deleteErr } = await admin.auth.admin.deleteUser(id);
    if (deleteErr) {
      return NextResponse.json(
        { error: deleteErr.message || 'Failed to delete student account.' },
        { status: 500 }
      );
    }

    return NextResponse.json({ message: 'Student deleted successfully.' });
  } catch {
    return NextResponse.json(
      { error: 'Failed to delete student.' },
      { status: 500 }
    );
  }
}
